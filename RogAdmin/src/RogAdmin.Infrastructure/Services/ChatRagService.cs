using System.Globalization;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using RogAdmin.Application.Dtos.Public;
using RogAdmin.Application.Exceptions;
using RogAdmin.Application.Interfaces;
using RogAdmin.Domain.Entities;
using RogAdmin.Domain.Enums;
using RogAdmin.Infrastructure.Persistence;

namespace RogAdmin.Infrastructure.Services;

/// <summary>
/// Dịch vụ Chatbot Hybrid RAG tư vấn chuyên sâu theo nhu cầu sử dụng,
/// đọc trực tiếp toàn bộ catalog, thông số CPU/GPU/RAM/Pin, giá bán, tồn kho,
/// mã giảm giá, đại lý và bảo hành từ DB qua IMemoryCache.
/// </summary>
public partial class ChatRagService(
    RogAdminDbContext db,
    IMemoryCache cache,
    IConfiguration configuration,
    ILogger<ChatRagService> logger) : IChatRagService
{
    private const string SnapshotCacheKey = "rog_chat_rag_catalog_snapshot_v1";
    private static readonly CultureInfo ViCulture = CultureInfo.GetCultureInfo("vi-VN");

    private static readonly HttpClient GeminiHttp = new()
    {
        Timeout = TimeSpan.FromSeconds(45)
    };

    private static readonly HashSet<string> StopWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "toi", "minh", "ban", "shop", "ad", "admin", "em", "anh", "chi", "cho", "hoi",
        "tu", "van", "tim", "muon", "mua", "xem", "co", "khong", "ko", "k", "la", "gi",
        "nao", "sao", "nhieu", "bao", "gia", "tam", "khoang", "duoi", "tren", "den",
        "so", "sanh", "voi", "va", "hay", "hoac", "vs", "tot", "nhat", "hon", "manh",
        "re", "dat", "may", "con", "chiec", "cai", "mau", "dong", "loai", "hang",
        "cau", "hinh", "thong", "ky", "thuat", "chitiet", "chi", "tiet",
        "trieu", "tr", "cu", "vnd", "dong", "d", "gb", "tb", "inch", "hz",
        "dien", "thoai", "laptop", "tinh", "trau", "ngon", "khoe",
        "lam", "de", "phuc", "vu", "nhu", "cau", "dung", "chinh", "nhe", "a", "oi"
    };

    [GeneratedRegex(@"(?:từ|tu|tầm|tam|khoảng|khoang)\s*(\d+(?:[.,]\d+)?)\s*(?:đến|den|tới|toi|-|–)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr|củ|cu|m)\b", RegexOptions.IgnoreCase)]
    private static partial Regex PriceRangeRegex();

    [GeneratedRegex(@"(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr|củ|cu|m)\b", RegexOptions.IgnoreCase)]
    private static partial Regex ShortDashRangeRegex();

    [GeneratedRegex(@"(?:dưới|duoi|<=|nhỏ hơn|nho hon|tối đa|toi da|không quá|khong qua)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr|củ|cu|m)\b", RegexOptions.IgnoreCase)]
    private static partial Regex MaxPriceRegex();

    [GeneratedRegex(@"(?:trên|tren|>=|lớn hơn|lon hon|tối thiểu|toi thieu|ít nhất|it nhat)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr|củ|cu|m)\b", RegexOptions.IgnoreCase)]
    private static partial Regex MinPriceRegex();

    [GeneratedRegex(@"(?:tầm|tam|khoảng|khoang|quanh|xấp xỉ|xap xi)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr|củ|cu|m)\b", RegexOptions.IgnoreCase)]
    private static partial Regex ApproxPriceRegex();

    [GeneratedRegex(@"<QUICK_REPLIES>\s*(.*?)\s*</QUICK_REPLIES>", RegexOptions.Singleline | RegexOptions.IgnoreCase)]
    private static partial Regex QuickRepliesTagRegex();

    [GeneratedRegex(@"\b(?:ASUS\s+ROG|Republic\s+of\s+Gamers|ROG\s+Store\s+VN|ROG\s+Omni(?:\s+AI)?|ROG\s+Elite|ROG\s+Care)\b", RegexOptions.IgnoreCase)]
    private static partial Regex BrandPhraseRegex();

    [GeneratedRegex(@"\b(?:ASUS|ROG|Azure)\b", RegexOptions.IgnoreCase)]
    private static partial Regex SingleForbiddenBrandRegex();

    [GeneratedRegex(@"\[([^\]]+)\]\(([^)]+)\)")]
    private static partial Regex MarkdownLinkRegex();

    public async Task<RagChatResponse> AskAsync(RagChatRequest request, CancellationToken ct = default)
    {
        var rawMessage = (request.Message ?? "").Trim();
        if (string.IsNullOrWhiteSpace(rawMessage))
        {
            throw AppException.BadRequest("Vui lòng nhập nội dung câu hỏi.");
        }

        var apiKey = (configuration["Gemini:ApiKey"]
            ?? configuration["GEMINI_API_KEY"]
            ?? "").Trim();

        if (string.IsNullOrWhiteSpace(apiKey))
        {
            throw new AppException(
                "Chatbot AI chưa cấu hình GEMINI_API_KEY trên máy chủ. Hãy thêm biến môi trường GEMINI_API_KEY trên Render.",
                503);
        }

        var model = (configuration["Gemini:Model"]
            ?? configuration["GEMINI_MODEL"]
            ?? "gemini-2.5-flash").Trim();
        if (string.IsNullOrWhiteSpace(model))
        {
            model = "gemini-2.5-flash";
        }

        var snapshot = await GetOrBuildSnapshotAsync(ct);
        var intent = ParseQueryIntent(rawMessage, request.History);
        var selectedProducts = RetrieveProducts(snapshot, intent, maxResults: 12, out var hasProductMatch);

        var contextPrompt = BuildDatabaseContext(snapshot, intent, selectedProducts);
        var isFirstTurn = request.History == null || request.History.Count == 0;
        var rawReply = await CallGeminiAsync(apiKey, model, rawMessage, request.History, contextPrompt, isFirstTurn, ct);
        var (cleanReply, suggestedReplies) = ExtractQuickReplies(rawReply, intent, selectedProducts);

        cleanReply = SanitizeOutputProse(cleanReply, isBrandStoreReplacement: false);
        suggestedReplies = suggestedReplies
            .Select(s => SanitizeOutputProse(s, isBrandStoreReplacement: false))
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .ToList();

        var matchedDtos = hasProductMatch
            ? selectedProducts
                .Take(6)
                .Select(p => new RagMatchedProductDto(
                    p.Slug,
                    SanitizeForContext(p.Name, storeMode: false),
                    p.CategorySlug,
                    p.Price,
                    p.OldPrice,
                    SanitizeForContextNullable(p.DiscountLabel, storeMode: false),
                    p.StockStatusLabel,
                    p.StockQuantity,
                    p.ThumbnailUrl,
                    p.Path,
                    p.HighlightSpecs.Select(h => SanitizeForContext(h, storeMode: false)).ToList()))
                .ToList()
            : new List<RagMatchedProductDto>();

        return new RagChatResponse(
            cleanReply,
            matchedDtos,
            suggestedReplies,
            snapshot.Products.Count,
            model);
    }

    public async Task<RagChatResponse> StreamAskAsync(
        RagChatRequest request,
        Func<string, Task> onChunk,
        CancellationToken ct = default)
    {
        var rawMessage = (request.Message ?? "").Trim();
        if (string.IsNullOrWhiteSpace(rawMessage))
        {
            throw AppException.BadRequest("Vui lòng nhập nội dung câu hỏi.");
        }

        var apiKey = (configuration["Gemini:ApiKey"]
            ?? configuration["GEMINI_API_KEY"]
            ?? "").Trim();

        if (string.IsNullOrWhiteSpace(apiKey))
        {
            throw new AppException(
                "Chatbot AI chưa cấu hình GEMINI_API_KEY trên máy chủ. Hãy thêm biến môi trường GEMINI_API_KEY trên Render.",
                503);
        }

        var model = (configuration["Gemini:Model"]
            ?? configuration["GEMINI_MODEL"]
            ?? "gemini-2.5-flash").Trim();
        if (string.IsNullOrWhiteSpace(model))
        {
            model = "gemini-2.5-flash";
        }

        var snapshot = await GetOrBuildSnapshotAsync(ct);
        var intent = ParseQueryIntent(rawMessage, request.History);
        var selectedProducts = RetrieveProducts(snapshot, intent, maxResults: 12, out var hasProductMatch);

        var contextPrompt = BuildDatabaseContext(snapshot, intent, selectedProducts);
        var isFirstTurn = request.History == null || request.History.Count == 0;

        var rawReply = await StreamGeminiAsync(apiKey, model, rawMessage, request.History, contextPrompt, isFirstTurn, onChunk, ct);
        var (cleanReply, suggestedReplies) = ExtractQuickReplies(rawReply, intent, selectedProducts);

        cleanReply = SanitizeOutputProse(cleanReply, isBrandStoreReplacement: false);
        suggestedReplies = suggestedReplies
            .Select(s => SanitizeOutputProse(s, isBrandStoreReplacement: false))
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .ToList();

        var matchedDtos = hasProductMatch
            ? selectedProducts
                .Take(6)
                .Select(p => new RagMatchedProductDto(
                    p.Slug,
                    SanitizeForContext(p.Name, storeMode: false),
                    p.CategorySlug,
                    p.Price,
                    p.OldPrice,
                    SanitizeForContextNullable(p.DiscountLabel, storeMode: false),
                    p.StockStatusLabel,
                    p.StockQuantity,
                    p.ThumbnailUrl,
                    p.Path,
                    p.HighlightSpecs.Select(h => SanitizeForContext(h, storeMode: false)).ToList()))
                .ToList()
            : new List<RagMatchedProductDto>();

        return new RagChatResponse(
            cleanReply,
            matchedDtos,
            suggestedReplies,
            snapshot.Products.Count,
            model);
    }

    private async Task<CatalogSnapshot> GetOrBuildSnapshotAsync(CancellationToken ct)
    {
        if (cache.TryGetValue(SnapshotCacheKey, out CatalogSnapshot? cached) && cached is not null)
        {
            return cached;
        }

        var rawProducts = await db.Products
            .AsNoTracking()
            .AsSplitQuery()
            .Where(p => p.IsActive)
            .Include(p => p.Price)
            .Include(p => p.Specs)
            .ToListAsync(ct);

        var categories = await db.ProductCategories
            .AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.SortOrder)
            .ToListAsync(ct);

        var now = DateTime.UtcNow;
        var coupons = await db.Coupons
            .AsNoTracking()
            .Where(c => c.IsActive && (c.ValidTo == null || c.ValidTo >= now) && c.UsedCount < c.UsageLimit)
            .OrderByDescending(c => c.DiscountValue)
            .ToListAsync(ct);

        var warrantyPolicies = await db.WarrantyPolicies
            .AsNoTracking()
            .Where(w => w.IsActive)
            .OrderBy(w => w.SortOrder)
            .ToListAsync(ct);

        var serviceCenters = await db.ServiceCenters
            .AsNoTracking()
            .Where(s => s.IsActive)
            .OrderBy(s => s.SortOrder)
            .ToListAsync(ct);

        var dealers = await db.Dealers
            .AsNoTracking()
            .OrderByDescending(d => d.IsOfficialPartner)
            .ThenByDescending(d => d.StoreCount)
            .ToListAsync(ct);

        var settings = await db.SiteSettings
            .AsNoTracking()
            .Where(s => s.Key == "CompanyName" || s.Key == "CompanyHotline" || s.Key == "CompanyEmail" || s.Key == "CompanyAddress")
            .ToDictionaryAsync(s => s.Key, s => s.Value, ct);

        var (companyDoc, benchmarkDoc) = LoadKnowledgeDocuments();

        var indexedProducts = rawProducts
            .Select(BuildIndexedProduct)
            .ToList();

        var categoryCounts = indexedProducts
            .GroupBy(p => p.CategorySlug)
            .Select(g => new CategoryCountSummary(
                g.Key,
                g.Count(),
                g.Where(x => x.Price is > 1000).Select(x => x.Price!.Value).DefaultIfEmpty(0).Min(),
                g.Where(x => x.Price is > 0).Select(x => x.Price!.Value).DefaultIfEmpty(0).Max()))
            .OrderByDescending(c => c.Count)
            .ToList();

        var snapshot = new CatalogSnapshot(
            indexedProducts,
            categories,
            categoryCounts,
            coupons,
            warrantyPolicies,
            serviceCenters,
            dealers,
            settings,
            companyDoc,
            benchmarkDoc);

        cache.Set(SnapshotCacheKey, snapshot, TimeSpan.FromSeconds(60));
        return snapshot;
    }

    private static IndexedProduct BuildIndexedProduct(Product p)
    {
        var orderedSpecs = p.Specs
            .OrderBy(s => s.OrderIndex)
            .ToList();

        var specLines = orderedSpecs
            .Select(s => $"{s.SpecKey}: {s.SpecValue}")
            .ToList();

        var highlights = ExtractHighlightSpecs(orderedSpecs);

        var priceVal = p.Price?.Price;
        var oldPriceVal = p.Price?.OldPrice;
        var stockStatus = p.Price?.StockStatus ?? StockStatus.InStock;
        var stockQty = p.Price?.StockQuantity ?? 0;

        var stockLabel = stockStatus switch
        {
            StockStatus.OutOfStock => "Hết hàng",
            StockStatus.PreOrder => "Đặt trước",
            _ => stockQty > 0 ? $"Còn hàng ({stockQty})" : "Còn hàng"
        };

        var path = NormalizeProductPath(p.BasePath, p.Slug);
        var foldedName = FoldText($"{p.Name} {p.ModelCode} {p.Slug.Replace('/', ' ')}");
        var foldedSpecs = FoldText(string.Join(" | ", specLines));
        var foldedMeta = FoldText($"{p.CategorySlug} {p.Tagline}");

        return new IndexedProduct(
            p.Id,
            p.Slug,
            p.Name,
            p.CategorySlug,
            p.ModelCode,
            p.Tagline,
            p.ThumbnailUrl,
            path,
            priceVal,
            oldPriceVal,
            p.Price?.DiscountLabel,
            stockStatus,
            stockQty,
            stockLabel,
            p.IsHot,
            p.IsFeatured,
            specLines,
            highlights,
            foldedName,
            foldedSpecs,
            foldedMeta);
    }

    private static List<string> ExtractHighlightSpecs(List<ProductSpec> specs)
    {
        if (specs.Count == 0) return [];

        string[] priorityKeys =
        [
            "cpu", "chip", "vi xu ly", "gpu", "do hoa", "ram", "man hinh", "o cung", "luu tru", "pin", "sac"
        ];

        var picked = new List<string>();
        foreach (var pri in priorityKeys)
        {
            var match = specs.FirstOrDefault(s =>
                FoldText(s.SpecKey).Contains(pri, StringComparison.Ordinal)
                && !picked.Any(x => x.StartsWith(s.SpecKey + ":", StringComparison.OrdinalIgnoreCase)));
            if (match is not null)
            {
                var val = match.SpecValue.Length > 70 ? match.SpecValue[..67] + "..." : match.SpecValue;
                picked.Add($"{match.SpecKey}: {val}");
            }
            if (picked.Count >= 4) break;
        }

        if (picked.Count < 4)
        {
            foreach (var s in specs)
            {
                if (picked.Count >= 4) break;
                var line = $"{s.SpecKey}: {(s.SpecValue.Length > 70 ? s.SpecValue[..67] + "..." : s.SpecValue)}";
                if (!picked.Contains(line))
                {
                    picked.Add(line);
                }
            }
        }

        return picked;
    }

    private static string NormalizeProductPath(string? basePath, string slug)
    {
        var raw = !string.IsNullOrWhiteSpace(basePath) ? basePath.Trim() : $"/vn/{slug.TrimStart('/')}";
        if (!raw.StartsWith('/')) raw = "/" + raw;
        if (!raw.StartsWith("/vn/", StringComparison.OrdinalIgnoreCase) && raw != "/vn")
        {
            raw = "/vn" + raw;
        }
        return raw;
    }

    private static QueryIntent ParseQueryIntent(string message, List<ChatHistoryMessageDto>? history)
    {
        var folded = FoldText(message);

        // Luôn lấy ngữ cảnh 2 tin user gần nhất để giữ danh mục/ngân sách khi khách trả lời câu hỏi gợi mở
        var recentUserTexts = history?
            .Where(h => h.Role.Equals("user", StringComparison.OrdinalIgnoreCase))
            .TakeLast(2)
            .Select(h => h.Text)
            .ToList() ?? [];

        var recentCombinedFolded = FoldText(string.Join(" ", recentUserTexts));

        var currentCategories = DetectCategoryHints(folded);
        var categoryHints = currentCategories.Count > 0
            ? currentCategories
            : DetectCategoryHints(recentCombinedFolded);

        var (minPrice, maxPrice) = ExtractBudgetBounds(message);
        if (minPrice == null && maxPrice == null && recentUserTexts.Count > 0)
        {
            // Nếu tin hiện tại là câu nối tiếp ("con nào mỏng nhẹ hơn?", "pin sao?") giữ tầm giá gần nhất
            var isFollowUp = folded.Length < 60 && !folded.Contains("bao nhieu");
            if (isFollowUp)
            {
                (minPrice, maxPrice) = ExtractBudgetBounds(recentUserTexts[^1]);
            }
        }

        var useCaseCombined = $"{folded} {recentCombinedFolded}";
        var useCases = DetectUseCases(folded);
        if (useCases.Count == 0 && !string.IsNullOrWhiteSpace(recentCombinedFolded))
        {
            useCases = DetectUseCases(useCaseCombined);
        }

        var isComparison = folded.Contains("so sanh") || folded.Contains(" vs ") || folded.Contains("khac gi") || folded.Contains("nen chon");
        var preferCheapest = folded.Contains("re nhat") || folded.Contains("gia thap") || folded.Contains("tiet kiem") || folded.Contains("sinh vien");
        var preferFlagship = folded.Contains("manh nhat") || folded.Contains("dat nhat") || folded.Contains("cao cap nhat") || folded.Contains("flagship") || folded.Contains("khung nhat");
        var preferPromo = folded.Contains("giam gia") || folded.Contains("khuyen mai") || folded.Contains("sale") || folded.Contains("voucher") || folded.Contains("ma giam");
        var wantsWarranty = folded.Contains("bao hanh") || folded.Contains("sua chua") || folded.Contains("trung tam");
        var wantsDealers = folded.Contains("dai ly") || folded.Contains("mua o dau") || folded.Contains("cua hang") || folded.Contains("showroom");
        var wantsCompanyInfo = ContainsAny(folded, "sendino", "dong thap", "divo", "doanh nghiep", "cong ty", "gioi thieu", "linh vuc", "uy tin", "dich vu", "hau mai", "o dau", "dia chi");
        var wantsHardwareBench = isComparison
            || useCases.Count > 0
            || ContainsAny(folded, "cpu", "gpu", "chip", "vga", "rtx", "core", "ryzen", "snapdragon", "dimensity", "apple a", "manh", "hieu nang", "antutu", "geekbench", "vram", "tgp", "pin", "render", "ai", "game");

        var clauses = SplitComparisonClauses(folded);
        var currentTokens = TokenizeMeaningful(folded);
        var effectiveTokens = currentTokens.Count > 0
            ? currentTokens
            : TokenizeMeaningful(recentCombinedFolded);

        // Câu hỏi còn chung chung (chưa rõ mục đích sử dụng & chưa có tầm giá & không nhắc tên model cụ thể)
        var isBroadConsultative = !isComparison
            && minPrice == null
            && maxPrice == null
            && useCases.Count == 0
            && currentTokens.Count <= 2
            && !wantsWarranty
            && !wantsDealers
            && !wantsCompanyInfo
            && !preferPromo;

        return new QueryIntent(
            message,
            folded,
            minPrice,
            maxPrice,
            categoryHints,
            useCases,
            isComparison,
            isBroadConsultative,
            preferCheapest,
            preferFlagship,
            preferPromo,
            wantsWarranty,
            wantsDealers,
            wantsCompanyInfo,
            wantsHardwareBench,
            clauses,
            effectiveTokens);
    }

    private static (decimal? MinPrice, decimal? MaxPrice) ExtractBudgetBounds(string message)
    {
        decimal? minPrice = null;
        decimal? maxPrice = null;

        var rangeMatch = PriceRangeRegex().Match(message);
        if (!rangeMatch.Success) rangeMatch = ShortDashRangeRegex().Match(message);
        if (rangeMatch.Success
            && TryParseMillion(rangeMatch.Groups[1].Value, out var lowM)
            && TryParseMillion(rangeMatch.Groups[2].Value, out var highM))
        {
            minPrice = Math.Min(lowM, highM) * 1_000_000m;
            maxPrice = Math.Max(lowM, highM) * 1_000_000m;
        }
        else
        {
            var maxMatch = MaxPriceRegex().Match(message);
            if (maxMatch.Success && TryParseMillion(maxMatch.Groups[1].Value, out var mMax))
            {
                maxPrice = mMax * 1_000_000m;
            }

            var minMatch = MinPriceRegex().Match(message);
            if (minMatch.Success && TryParseMillion(minMatch.Groups[1].Value, out var mMin))
            {
                minPrice = mMin * 1_000_000m;
            }

            if (minPrice == null && maxPrice == null)
            {
                var approxMatch = ApproxPriceRegex().Match(message);
                if (approxMatch.Success && TryParseMillion(approxMatch.Groups[1].Value, out var mApprox))
                {
                    var center = mApprox * 1_000_000m;
                    minPrice = center * 0.78m;
                    maxPrice = center * 1.22m;
                }
            }
        }

        return (minPrice, maxPrice);
    }

    private static List<UseCaseKind> DetectUseCases(string folded)
    {
        var list = new List<UseCaseKind>();
        if (ContainsAny(folded, "gaming", "choi game", "game", "fps", "valorant", "cs2", "lol", "lien quan", "pubg", "genshin", "wukong", "aaa", "esports", "stream"))
            list.Add(UseCaseKind.Gaming);
        if (ContainsAny(folded, "do hoa", "render", "3d", "blender", "premiere", "after effects", "davinci", "cad", "kien truc", "ai", "machine learning", "lap trinh", "code", "dev", "cntt", "it", "ky thuat", "edit video"))
            list.Add(UseCaseKind.CreatorAiDev);
        if (ContainsAny(folded, "van phong", "hoc tap", "sinh vien", "mong nhe", "di chuyen", "mang di", "cong tac", "excel", "word", "ke toan", "hoc sinh"))
            list.Add(UseCaseKind.OfficePortable);
        if (ContainsAny(folded, "chup anh", "camera", "quay phim", "quay video", "vlog", "tiktok", "pin trau", "pin lau", "sac nhanh", "chong nuoc"))
            list.Add(UseCaseKind.CameraBattery);
        if (ContainsAny(folded, "build pc", "lap pc", "nang cap pc", "thung may", "case pc"))
            list.Add(UseCaseKind.PcBuild);
        return list;
    }

    private static bool TryParseMillion(string raw, out decimal value)
    {
        return decimal.TryParse(raw.Replace(',', '.'), NumberStyles.Any, CultureInfo.InvariantCulture, out value);
    }

    private static List<string> DetectCategoryHints(string folded)
    {
        var hints = new List<string>();
        void AddIf(bool cond, params string[] slugs)
        {
            if (cond) hints.AddRange(slugs);
        }

        AddIf(ContainsAny(folded, "laptop", "may tinh xach tay", "notebook", "scar", "zephyrus", "strix", "flow", "macbook"),
            "laptops", "laptops-group", "macbook-pro");
        AddIf(ContainsAny(folded, "dien thoai", "dt", "phone", "smartphone", "iphone", "samsung", "galaxy", "xiaomi", "oppo", "vivo", "realme", "honor", "rog phone"),
            "phones", "phones-group", "smartphones", "iphone-18-pro", "iphone-duo");
        AddIf(ContainsAny(folded, "card", "vga", "rtx 40", "rtx 50", "radeon", "rx "),
            "graphics-cards", "graphics-cards-group", "external-graphics-docks");
        AddIf(ContainsAny(folded, "bo mach", "mainboard", "motherboard", "z890", "x870", "b850", "b760"),
            "motherboards", "motherboards-group");
        AddIf(ContainsAny(folded, "man hinh", "monitor", "oled", "swift", "pg27", "pg32", "pg34", "xg25"),
            "monitors", "monitors-group");
        AddIf(ContainsAny(folded, "cam tay", "handheld", "rog ally"),
            "gaming-handhelds", "gaming-handhelds-group");
        AddIf(ContainsAny(folded, "ban phim", "keyboard", "azoth", "falchion"),
            "keyboards", "keyboards-group");
        AddIf(ContainsAny(folded, "chuot", "mouse", "lot chuot", "harpe", "keris"),
            "mice-mouse-pads");
        AddIf(ContainsAny(folded, "tai nghe", "headset", "am thanh", "delta", "pelta", "cetra"),
            "headsets-audio", "headsets-audio-group");
        AddIf(ContainsAny(folded, "tan nhiet", "cooler", "ryujin", "ryuo"),
            "cooling");
        AddIf(ContainsAny(folded, "nguon", "psu", "thor", "loki"),
            "power-supply-units");

        return hints.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
    }

    private static List<string> SplitComparisonClauses(string folded)
    {
        var cleaned = folded
            .Replace("so sanh giua", " ")
            .Replace("so sanh", " ")
            .Replace(" vs ", "|")
            .Replace(" hay ", "|")
            .Replace(" voi ", "|")
            .Replace(" va ", "|")
            .Replace(",", "|");

        return cleaned.Split('|', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(p => TokenizeMeaningful(p).Count > 0)
            .Take(4)
            .ToList();
    }

    private static List<string> TokenizeMeaningful(string folded)
    {
        return folded
            .Split([' ', '\t', '\r', '\n', ',', '.', '?', '!', ':', ';', '(', ')', '[', ']', '/', '\\', '+', '&'],
                StringSplitOptions.RemoveEmptyEntries)
            .Where(t => t.Length >= 2 && !StopWords.Contains(t))
            .Distinct(StringComparer.Ordinal)
            .ToList();
    }

    private static bool ContainsAny(string text, params string[] terms) =>
        terms.Any(t => text.Contains(t, StringComparison.Ordinal));

    private static List<IndexedProduct> RetrieveProducts(
        CatalogSnapshot snapshot,
        QueryIntent intent,
        int maxResults,
        out bool hasProductMatch)
    {
        var selected = new List<IndexedProduct>();
        var selectedIds = new HashSet<int>();

        // 1. Nếu là câu hỏi thuần giới thiệu doanh nghiệp / bảo hành / đại lý / mã giảm giá -> không đính kèm thẻ sản phẩm thừa
        var onlyServiceQuery = (intent.WantWarranty || intent.WantDealers || intent.PreferPromo || intent.WantCompanyInfo)
            && !intent.IsComparison
            && intent.CategoryHints.Count == 0
            && intent.UseCases.Count == 0
            && intent.MinPrice == null
            && intent.MaxPrice == null
            && !snapshot.Products.Any(p => intent.AllTokens.Any(t => p.FoldedName.Contains(t, StringComparison.Ordinal)));

        if (onlyServiceQuery)
        {
            hasProductMatch = false;
            return selected;
        }

        hasProductMatch = true;

        // 2. Nếu là câu hỏi so sánh >= 2 vế rõ ràng, lấy top cho từng vế trước
        if (intent.IsComparison && intent.Clauses.Count >= 2)
        {
            foreach (var clause in intent.Clauses)
            {
                var clauseTokens = TokenizeMeaningful(clause);
                if (clauseTokens.Count == 0) continue;

                var bestForClause = snapshot.Products
                    .Select(p => new { Product = p, Score = ScoreProduct(p, intent, clause, clauseTokens) })
                    .Where(x => x.Score > 0)
                    .OrderByDescending(x => x.Score)
                    .ThenByDescending(x => x.Product.Specs.Count)
                    .Take(3)
                    .ToList();

                foreach (var item in bestForClause)
                {
                    if (selectedIds.Add(item.Product.Id))
                    {
                        selected.Add(item.Product);
                    }
                }
            }
        }

        // 3. Lọc theo danh mục + ngân sách (loại bỏ dữ liệu test bất thường như giá <= 1000₫)
        var candidates = snapshot.Products
            .Where(p => p.Price is null or > 1000)
            .AsEnumerable();

        if (intent.CategoryHints.Count > 0)
        {
            var inCat = candidates.Where(p => intent.CategoryHints.Contains(p.CategorySlug, StringComparer.OrdinalIgnoreCase)).ToList();
            if (inCat.Count > 0)
            {
                candidates = inCat;
            }
        }

        if (intent.MinPrice != null || intent.MaxPrice != null)
        {
            var inBudget = candidates.Where(p =>
                p.Price is > 1000
                && (intent.MinPrice == null || p.Price.Value >= intent.MinPrice.Value)
                && (intent.MaxPrice == null || p.Price.Value <= intent.MaxPrice.Value)).ToList();

            if (inBudget.Count > 0)
            {
                candidates = inBudget;
            }
        }

        var candidateList = candidates.ToList();

        // 4. Nếu câu hỏi còn rộng (chưa nêu ngân sách & nhu cầu & model cụ thể):
        //    Chọn phân tầng đa phân khúc (Phổ thông + Tầm trung + Cao cấp) thay vì chỉ dồn máy đắt nhất!
        if (intent.IsBroadConsultative && candidateList.Count > 6)
        {
            var sortedByPrice = candidateList
                .Where(p => p.Price is > 1000)
                .OrderByDescending(p => p.Specs.Count > 0 ? 1 : 0)
                .ThenBy(p => p.Price!.Value)
                .ToList();

            var withSpecs = sortedByPrice.Where(p => p.Specs.Count > 0).ToList();
            var pool = withSpecs.Count >= 6 ? withSpecs : sortedByPrice;

            if (pool.Count > 0)
            {
                int n = pool.Count;
                int[] pickIndices =
                [
                    0, Math.Min(n - 1, Math.Max(0, n / 6)),
                    Math.Min(n - 1, n / 3), Math.Min(n - 1, n / 2),
                    Math.Min(n - 1, (n * 2) / 3), Math.Min(n - 1, (n * 5) / 6),
                    Math.Max(0, n - 2), n - 1
                ];
                foreach (var idx in pickIndices.Distinct())
                {
                    var p = pool[idx];
                    if (selectedIds.Add(p.Id)) selected.Add(p);
                    if (selected.Count >= maxResults) break;
                }
            }
        }

        var scored = candidateList
            .Select(p => new { Product = p, Score = ScoreProduct(p, intent, intent.FoldedQuery, intent.AllTokens) })
            .ToList();

        IEnumerable<IndexedProduct> ranked;
        if (intent.PreferCheapest)
        {
            ranked = scored
                .Where(x => x.Product.Price is > 1000)
                .OrderByDescending(x => x.Score >= 15 ? 1 : 0)
                .ThenByDescending(x => x.Score)
                .ThenBy(x => x.Product.Price!.Value)
                .Select(x => x.Product);
        }
        else if (intent.PreferFlagship)
        {
            ranked = scored
                .OrderByDescending(x => x.Score >= 15 ? 1 : 0)
                .ThenByDescending(x => x.Score)
                .ThenByDescending(x => x.Product.Price ?? 0m)
                .Select(x => x.Product);
        }
        else if (intent.MinPrice != null || intent.MaxPrice != null || intent.UseCases.Count > 0)
        {
            ranked = scored
                .OrderByDescending(x => x.Score)
                .ThenByDescending(x => x.Product.Specs.Count > 0 ? 1 : 0)
                .ThenByDescending(x => x.Product.Price ?? 0m)
                .Select(x => x.Product);
        }
        else
        {
            ranked = scored
                .Where(x => x.Score > 0)
                .OrderByDescending(x => x.Score)
                .ThenByDescending(x => x.Product.Specs.Count > 0 ? 1 : 0)
                .ThenByDescending(x => x.Product.IsFeatured || x.Product.IsHot ? 1 : 0)
                .ThenByDescending(x => x.Product.Price ?? 0m)
                .Select(x => x.Product);
        }

        foreach (var p in ranked)
        {
            if (selected.Count >= maxResults) break;
            if (selectedIds.Add(p.Id))
            {
                selected.Add(p);
            }
        }

        if (selected.Count == 0)
        {
            foreach (var p in snapshot.Products
                .Where(p => p.Price is null or > 1000)
                .OrderByDescending(x => x.IsFeatured)
                .ThenByDescending(x => x.IsHot)
                .ThenByDescending(x => x.Specs.Count)
                .ThenByDescending(x => x.Price ?? 0m)
                .Take(8))
            {
                if (selectedIds.Add(p.Id)) selected.Add(p);
            }
        }

        return selected;
    }

    private static double ScoreProduct(IndexedProduct p, QueryIntent intent, string clauseFolded, List<string> tokens)
    {
        double score = 0;

        // 1. Danh mục
        if (intent.CategoryHints.Count > 0)
        {
            if (intent.CategoryHints.Contains(p.CategorySlug, StringComparer.OrdinalIgnoreCase))
                score += 24;
            else
                score -= 120;
        }

        // 2. Ngân sách
        if (intent.MinPrice != null || intent.MaxPrice != null)
        {
            if (p.Price is null or <= 1000)
            {
                score -= 80;
            }
            else
            {
                var pr = p.Price.Value;
                var inRange = (intent.MinPrice == null || pr >= intent.MinPrice.Value)
                              && (intent.MaxPrice == null || pr <= intent.MaxPrice.Value);
                score += inRange ? 60 : -200;
            }
        }

        // 3. Điểm phù hợp theo nhu cầu sử dụng (Use-case -> Specs/Category)
        var specAndName = $"{p.FoldedName} {p.FoldedSpecs} {p.FoldedMeta}";
        foreach (var uc in intent.UseCases)
        {
            switch (uc)
            {
                case UseCaseKind.Gaming:
                    if (ContainsAny(specAndName, "rtx", "geforce", "rog", "strix", "scar", "240hz", "165hz", "144hz", "120hz", "snapdragon 8", "rog phone", "ally"))
                        score += 22;
                    break;
                case UseCaseKind.CreatorAiDev:
                    if (ContainsAny(specAndName, "core ultra", "ryzen 9", "ryzen ai", "rtx 40", "rtx 50", "32gb", "64gb", "oled", "100% dci-p3", "nebula", "apple m", "macbook", "a19", "a18"))
                        score += 24;
                    if (ContainsAny(specAndName, "32gb", "64gb", "2tb", "4tb"))
                        score += 10;
                    break;
                case UseCaseKind.OfficePortable:
                    if (ContainsAny(specAndName, "zephyrus", "flow", "macbook", "ipad", "air", "1.4", "1.5", "1.6", "1.8", "mong nhe", "pin", "whr"))
                        score += 22;
                    // Máy trạm quá nặng (> 2.8kg) kém hợp khi ưu tiên mang đi hằng ngày
                    if (ContainsAny(specAndName, "3.10 kg", "3.1 kg", "3.2 kg") && p.Price > 80_000_000m)
                        score -= 10;
                    break;
                case UseCaseKind.CameraBattery:
                    if (ContainsAny(specAndName, "48mp", "50mp", "200mp", "camera", "ois", "tele", "pro max", "ultra", "5000", "5500", "6000", "6500", "7000", "mah", "sac nhanh"))
                        score += 22;
                    break;
                case UseCaseKind.PcBuild:
                    if (p.CategorySlug is "graphics-cards" or "motherboards" or "power-supply-units" or "cooling" or "cases" or "monitors")
                        score += 25;
                    break;
            }
        }

        // 4. Khuyến mãi
        if (intent.PreferPromo)
        {
            var hasDiscount = (p.OldPrice != null && p.Price != null && p.OldPrice > p.Price)
                              || !string.IsNullOrWhiteSpace(p.DiscountLabel);
            if (hasDiscount) score += 18;
        }

        // 5. Khớp cụm từ nguyên vẹn
        if (clauseFolded.Length >= 4 && p.FoldedName.Contains(clauseFolded, StringComparison.Ordinal))
        {
            score += 95;
        }

        // 6. Khớp token theo Tên / Specs / Meta
        int nameHits = 0, specHits = 0;
        foreach (var tok in tokens)
        {
            var inName = p.FoldedName.Contains(tok, StringComparison.Ordinal);
            var inSpec = p.FoldedSpecs.Contains(tok, StringComparison.Ordinal);
            var inMeta = p.FoldedMeta.Contains(tok, StringComparison.Ordinal);

            if (inName)
            {
                nameHits++;
                score += tok.Any(char.IsDigit) ? 26 : 16;
            }
            else if (inSpec)
            {
                specHits++;
                score += tok.Any(char.IsDigit) ? 16 : 11;
            }
            else if (inMeta)
            {
                score += 6;
            }
        }

        if (tokens.Count >= 2 && nameHits + specHits >= tokens.Count)
        {
            score += 30;
        }

        if (p.Specs.Count > 0 && score > 0) score += 5;
        if (p.StockStatus == StockStatus.InStock && score > 0) score += 2;

        return score;
    }

    private static string BuildDatabaseContext(
        CatalogSnapshot snapshot,
        QueryIntent intent,
        List<IndexedProduct> selectedProducts)
    {
        var sb = new StringBuilder();
        sb.AppendLine("<DATABASE_CONTEXT>");
        sb.AppendLine("[TONG_QUAN_KHO_HANG]");
        sb.AppendLine($"Tong so san pham dang ban trong DB: {snapshot.Products.Count}");
        foreach (var c in snapshot.CategoryCounts)
        {
            var minStr = c.MinPrice > 0 ? FormatVnd(c.MinPrice) : "N/A";
            var maxStr = c.MaxPrice > 0 ? FormatVnd(c.MaxPrice) : "N/A";
            sb.AppendLine($"- Danh muc '{c.CategorySlug}': {c.Count} san pham (gia tu {minStr} den {maxStr})");
        }

        if (intent.UseCases.Count > 0 || intent.MinPrice != null || intent.MaxPrice != null)
        {
            sb.AppendLine("\n[PHAN_TICH_NHU_CAU_KHACH_HANG]");
            if (intent.UseCases.Count > 0)
                sb.AppendLine($"- Nhu cau su dung da nhan dien: {string.Join(", ", intent.UseCases)}");
            if (intent.MinPrice != null || intent.MaxPrice != null)
                sb.AppendLine($"- Ngan sach khach neu: {(intent.MinPrice.HasValue ? FormatVnd(intent.MinPrice.Value) : "0 ₫")} -> {(intent.MaxPrice.HasValue ? FormatVnd(intent.MaxPrice.Value) : "Khong gioi han")}");
        }
        else if (intent.IsBroadConsultative)
        {
            sb.AppendLine("\n[LUU_Y_TU_VAN]");
            sb.AppendLine("- Khach chua neu ro muc dich su dung (choi game / do hoa-lap trinh / van phong-hoc tap / quay chup) hoac ngan sach cu the.");
            sb.AppendLine("- Hay goi y ngan gon theo 2-3 muc ngan sach tu danh sach ben duoi VA hoi nguoc lai 2-3 cau ngan de chot dung nhu cau.");
        }

        if (!string.IsNullOrWhiteSpace(snapshot.CompanyKnowledgeMd))
        {
            sb.AppendLine("\n[TAI_LIEU_DOANH_NGHIEP_SENDINO_DONG_THAP]");
            sb.AppendLine(snapshot.CompanyKnowledgeMd);
        }

        if (intent.WantHardwareBench && !string.IsNullOrWhiteSpace(snapshot.HardwareBenchmarkMd))
        {
            sb.AppendLine("\n[TAI_LIEU_BENCHMARK_CPU_GPU_CHIP_THAM_KHAO]");
            sb.AppendLine(snapshot.HardwareBenchmarkMd);
        }

        if (snapshot.Settings.Count > 0)
        {
            sb.AppendLine("\n[THONG_TIN_CUA_HANG]");
            foreach (var kv in snapshot.Settings)
            {
                sb.AppendLine($"- {kv.Key}: {SanitizeForContext(kv.Value, storeMode: true)}");
            }
        }

        if (selectedProducts.Count > 0)
        {
            sb.AppendLine("\n[SAN_PHAM_PHU_HOP_NHAT_TU_DB]");
            foreach (var p in selectedProducts)
            {
                sb.AppendLine($"### {SanitizeForContext(p.Name, storeMode: false)}");
                sb.AppendLine($"- Path: {p.Path}");
                sb.AppendLine($"- CategorySlug: {p.CategorySlug} | ModelCode: {SanitizeForContext(p.ModelCode, storeMode: false)}");
                if (p.Price is > 0)
                {
                    sb.Append($"- Gia ban: {FormatVnd(p.Price.Value)}");
                    if (p.OldPrice is > 0 && p.OldPrice > p.Price)
                        sb.Append($" | Gia cu: {FormatVnd(p.OldPrice.Value)}");
                    if (!string.IsNullOrWhiteSpace(p.DiscountLabel))
                        sb.Append($" | Khuyen mai: {SanitizeForContext(p.DiscountLabel, storeMode: false)}");
                    sb.AppendLine();
                }
                else
                {
                    sb.AppendLine("- Gia ban: Chua cap nhat gia");
                }
                sb.AppendLine($"- Tinh trang: {p.StockStatusLabel}");
                if (!string.IsNullOrWhiteSpace(p.Tagline))
                    sb.AppendLine($"- Mo ta ngan: {SanitizeForContext(p.Tagline, storeMode: false)}");
                if (p.Specs.Count > 0)
                {
                    sb.AppendLine("- Thong so ky thuat (Specs tu DB):");
                    foreach (var spec in p.Specs.Take(22))
                    {
                        sb.AppendLine($"  * {SanitizeForContext(spec, storeMode: false)}");
                    }
                }
                else
                {
                    sb.AppendLine("- Thong so ky thuat: Chua co bang Specs chi tiet trong DB (chi co ten/model/mo ta/gia o tren).");
                }
            }
        }

        if (snapshot.Coupons.Count > 0 && (intent.PreferPromo || intent.FoldedQuery.Contains("ma") || intent.FoldedQuery.Contains("thanh toan")))
        {
            sb.AppendLine("\n[MA_GIAM_GIA_DANG_HOAT_DONG]");
            foreach (var cp in snapshot.Coupons.Take(8))
            {
                var disc = cp.DiscountType == DiscountType.Percentage
                    ? $"{cp.DiscountValue:0.#}%"
                    : FormatVnd(cp.DiscountValue);
                var maxCap = cp.MaxDiscountAmount is > 0 ? $" (toi da {FormatVnd(cp.MaxDiscountAmount.Value)})" : "";
                sb.AppendLine($"- Code: {cp.Code} | {SanitizeForContext(cp.Title, storeMode: true)} | Giam {disc}{maxCap} | Don toi thieu {FormatVnd(cp.MinOrderValue)} | Con {Math.Max(0, cp.UsageLimit - cp.UsedCount)} luot");
            }
        }

        if (intent.WantWarranty)
        {
            if (snapshot.WarrantyPolicies.Count > 0)
            {
                sb.AppendLine("\n[CHINH_SACH_BAO_HANH]");
                foreach (var wp in snapshot.WarrantyPolicies)
                {
                    sb.AppendLine($"- {SanitizeForContext(wp.Title, storeMode: true)}: {SanitizeForContext(wp.Description, storeMode: true)}");
                }
            }
            if (snapshot.ServiceCenters.Count > 0)
            {
                sb.AppendLine("\n[TRUNG_TAM_BAO_HANH]");
                foreach (var sc in snapshot.ServiceCenters)
                {
                    sb.AppendLine($"- {SanitizeForContext(sc.Name, storeMode: true)} ({sc.City}): {SanitizeForContext(sc.Address, storeMode: true)} | DT: {sc.Phone} | Gio: {sc.OperatingHours}");
                }
            }
        }

        if (intent.WantDealers && snapshot.Dealers.Count > 0)
        {
            sb.AppendLine("\n[DAI_LY_CHINH_HANG]");
            foreach (var d in snapshot.Dealers)
            {
                sb.AppendLine($"- {SanitizeForContext(d.Name, storeMode: true)} | Khu vuc: {d.CityCoverage} | {d.StoreCount} cua hang | Hotline: {d.Hotline} | Web: {d.WebsiteUrl}");
            }
        }

        sb.AppendLine("</DATABASE_CONTEXT>");
        return sb.ToString();
    }

    private static object BuildGeminiPayload(
        string userMessage,
        List<ChatHistoryMessageDto>? history,
        string databaseContext,
        bool isFirstTurn)
    {
        var turnRule = isFirstTurn
            ? "- Đây là lượt chat đầu tiên: mở đầu bằng 1 câu chào tự nhiên, giới thiệu tên bạn là **AI SENDINO** (trợ lý của **SENDINO Đồng Tháp**)."
            : "- Đây là cuộc hội thoại đang tiếp diễn: KHÔNG lặp lại câu chào giới thiệu bản thân/tên công ty máy móc; đi thẳng vào câu trả lời tự nhiên như người thật đang chat tiếp.";

        var systemPrompt = $$"""
            Bạn tên là **AI SENDINO** — chuyên viên tư vấn công nghệ dày dặn kinh nghiệm của **SENDINO Đồng Tháp** (doanh nghiệp công nghệ tại tỉnh Đồng Tháp, hệ sinh thái Đồng Tháp DIVO).

            QUY TẮC BẮT BUỘC TUYỆT ĐỐI:
            1. **Cấm tuyệt đối tên thương hiệu bị hạn chế:** KHÔNG BAO GIỜ được nhắc tới các từ **"ROG"**, **"Republic of Gamers"**, **"ASUS"**, **"Azure"** trong câu trả lời của bạn (kể cả khi giải thích hay ví dụ). Mọi thông tin doanh nghiệp, dịch vụ, hậu mãi luôn gắn với **SENDINO Đồng Tháp**.
            2. **Số liệu chuẩn xác 100%:** Toàn bộ số lượng tồn kho, giá bán, giá cũ, mã giảm giá, địa chỉ và thông số cụ thể của sản phẩm PHẢI lấy từ `<DATABASE_CONTEXT>`. Các kiến thức chuyên sâu về hiệu năng CPU/GPU/AnTuTu/Geekbench/VRAM/TGP lấy từ `[TAI_LIEU_BENCHMARK_CPU_GPU_CHIP_THAM_KHAO]`. Tuyệt đối không tự bịa giá hoặc bịa thông số máy không có trong dữ liệu.
            3. **Giao tiếp TỰ NHIÊN NHƯ NGƯỜI THẬT:**
               {{turnRule}}
               - Dùng văn phong tiếng Việt tự nhiên, thân thiện, có tâm như kỹ sư tư vấn trực tiếp ở cửa hàng — tránh văn mẫu cứng nhắc ("Hệ thống xin trân trọng...", "Dưới đây là từ cơ sở dữ liệu...").
               - Nếu khách hỏi chung chung (chưa rõ mục đích dùng, tầm giá, hay độ gọn nhẹ): gợi ý nhanh 2–3 lựa chọn tiêu biểu trải từ dễ tiếp cận đến cao cấp rồi hỏi lại 1–2 câu ngắn tự nhiên để chốt đúng nhu cầu.
               - Nếu khách đã nói rõ nhu cầu & tầm giá: chọn 2–3 máy hợp nhất, nói rõ **vì sao CPU/GPU/VRAM/màn hình/pin của máy đó khớp với việc khách làm**, so sánh bằng bảng Markdown gọn khi cần đối chiếu 2+ máy và chốt lời khuyên rõ ràng.
            4. **Link sản phẩm:** Gắn link Markdown theo đúng `Path` trong context, ví dụ `[Strix SCAR 18 (2026)](/vn/...)` (giữ nguyên `Path`, không tự sửa URL).
            5. **Nút gợi ý nhanh:** Kết thúc câu trả lời bằng đúng 1 dòng tag (không giải thích thêm bên ngoài):
               `<QUICK_REPLIES>Gợi ý ngắn 1 | Gợi ý ngắn 2 | Gợi ý ngắn 3</QUICK_REPLIES>`
               *(Mỗi gợi ý < 45 ký tự, không chứa từ cấm ROG/ASUS/Azure).*
            """;

        var contents = new List<object>();
        if (history is { Count: > 0 })
        {
            foreach (var item in history.TakeLast(8))
            {
                if (string.IsNullOrWhiteSpace(item.Text)) continue;
                var role = item.Role.Equals("model", StringComparison.OrdinalIgnoreCase)
                           || item.Role.Equals("assistant", StringComparison.OrdinalIgnoreCase)
                    ? "model"
                    : "user";
                var trimmed = item.Text.Length > 1200 ? item.Text[..1200] : item.Text;
                contents.Add(new { role, parts = new[] { new { text = trimmed } } });
            }
        }

        contents.Add(new
        {
            role = "user",
            parts = new[]
            {
                new
                {
                    text = $"{databaseContext}\n\nCâu hỏi của khách hàng: {userMessage}"
                }
            }
        });

        return new
        {
            systemInstruction = new { parts = new[] { new { text = systemPrompt } } },
            contents,
            generationConfig = new
            {
                temperature = 0.25,
                maxOutputTokens = 1800,
                thinkingConfig = new { thinkingBudget = 0 }
            }
        };
    }

    private async Task<string> CallGeminiAsync(
        string apiKey,
        string model,
        string userMessage,
        List<ChatHistoryMessageDto>? history,
        string databaseContext,
        bool isFirstTurn,
        CancellationToken ct)
    {
        var payload = BuildGeminiPayload(userMessage, history, databaseContext, isFirstTurn);
        var endpoint = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(model)}:generateContent?key={Uri.EscapeDataString(apiKey)}";

        using var resp = await GeminiHttp.PostAsJsonAsync(endpoint, payload, ct);
        var rawJson = await resp.Content.ReadAsStringAsync(ct);

        if (!resp.IsSuccessStatusCode)
        {
            logger.LogWarning("Gemini API returned {Status}: {Body}", resp.StatusCode, rawJson);
            if ((int)resp.StatusCode == 429)
            {
                throw new AppException("Trợ lý AI đang nhận nhiều yêu cầu, vui lòng thử lại sau vài giây.", 429);
            }
            throw new AppException($"Không thể kết nối Google Gemini API ({(int)resp.StatusCode}).", 502);
        }

        using var doc = JsonDocument.Parse(rawJson);
        var extracted = ExtractTextFromGeminiResponse(doc.RootElement);
        if (!string.IsNullOrWhiteSpace(extracted))
        {
            return extracted;
        }

        return "Xin lỗi, mình chưa tổng hợp được câu trả lời cho câu hỏi này. Bạn hãy cho biết nhu cầu sử dụng (gaming, đồ họa, văn phòng...) và tầm giá nhé!";
    }

    private async Task<string> StreamGeminiAsync(
        string apiKey,
        string model,
        string userMessage,
        List<ChatHistoryMessageDto>? history,
        string databaseContext,
        bool isFirstTurn,
        Func<string, Task> onChunk,
        CancellationToken ct)
    {
        var payload = BuildGeminiPayload(userMessage, history, databaseContext, isFirstTurn);
        var endpoint = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(model)}:streamGenerateContent?alt=sse&key={Uri.EscapeDataString(apiKey)}";

        using var reqMsg = new HttpRequestMessage(HttpMethod.Post, endpoint)
        {
            Content = JsonContent.Create(payload)
        };

        using var resp = await GeminiHttp.SendAsync(reqMsg, HttpCompletionOption.ResponseHeadersRead, ct);
        if (!resp.IsSuccessStatusCode)
        {
            var errBody = await resp.Content.ReadAsStringAsync(ct);
            logger.LogWarning("Gemini SSE returned {Status}: {Body}", resp.StatusCode, errBody);
            if ((int)resp.StatusCode == 429)
            {
                throw new AppException("Trợ lý AI đang nhận nhiều yêu cầu, vui lòng thử lại sau vài giây.", 429);
            }
            throw new AppException($"Không thể kết nối Google Gemini API ({(int)resp.StatusCode}).", 502);
        }

        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        using var reader = new StreamReader(stream, Encoding.UTF8);

        var fullRaw = new StringBuilder();
        var emittedRawIndex = 0;
        const int StreamHoldbackChars = 22;

        while (!reader.EndOfStream && !ct.IsCancellationRequested)
        {
            var line = await reader.ReadLineAsync(ct);
            if (line is null) break;
            if (!line.StartsWith("data:", StringComparison.Ordinal)) continue;

            var dataJson = line[5..].Trim();
            if (string.IsNullOrEmpty(dataJson) || dataJson == "[DONE]") continue;

            try
            {
                using var doc = JsonDocument.Parse(dataJson);
                var partText = ExtractTextFromGeminiResponse(doc.RootElement);
                if (string.IsNullOrEmpty(partText)) continue;

                fullRaw.Append(partText);
                var current = fullRaw.ToString();
                var tagStart = current.IndexOf("<QUICK_REPLIES", StringComparison.OrdinalIgnoreCase);
                var safeEnd = tagStart >= 0 ? tagStart : current.Length;

                // Giữ lại tối đa StreamHoldbackChars + ranh giới từ để không cắt đôi "Republic of Gamers" / "ASUS" hoặc "<QUICK_REPLIES"
                var emitLimit = Math.Max(0, safeEnd - StreamHoldbackChars);
                if (emitLimit > emittedRawIndex)
                {
                    var slice = current[emittedRawIndex..emitLimit];
                    var lastSpace = slice.LastIndexOfAny([' ', '\n', '\r', '\t']);
                    if (lastSpace > 0)
                    {
                        var cut = emittedRawIndex + lastSpace + 1;
                        var delta = SanitizeOutputProse(current[emittedRawIndex..cut], isBrandStoreReplacement: false);
                        emittedRawIndex = cut;
                        if (!string.IsNullOrEmpty(delta))
                        {
                            await onChunk(delta);
                        }
                    }
                }
            }
            catch (JsonException)
            {
                // Bỏ qua frame không hợp lệ
            }
        }

        var finalRaw = fullRaw.ToString().Trim();
        var finalTagIdx = finalRaw.IndexOf("<QUICK_REPLIES", StringComparison.OrdinalIgnoreCase);
        var finalSafeEnd = finalTagIdx >= 0 ? finalTagIdx : finalRaw.Length;
        if (finalSafeEnd > emittedRawIndex)
        {
            var tailDelta = SanitizeOutputProse(finalRaw[emittedRawIndex..finalSafeEnd], isBrandStoreReplacement: false);
            if (!string.IsNullOrEmpty(tailDelta))
            {
                await onChunk(tailDelta);
            }
        }
        return string.IsNullOrWhiteSpace(finalRaw)
            ? "Xin lỗi, mình chưa tổng hợp được câu trả lời cho câu hỏi này. Bạn hãy cho biết nhu cầu sử dụng (gaming, đồ họa, văn phòng...) và tầm giá nhé!"
            : finalRaw;
    }

    private static string ExtractTextFromGeminiResponse(JsonElement root)
    {
        if (root.TryGetProperty("candidates", out var cands)
            && cands.ValueKind == JsonValueKind.Array
            && cands.GetArrayLength() > 0)
        {
            var first = cands[0];
            if (first.TryGetProperty("content", out var content)
                && content.TryGetProperty("parts", out var parts)
                && parts.ValueKind == JsonValueKind.Array)
            {
                var textParts = new List<string>();
                foreach (var part in parts.EnumerateArray())
                {
                    if (part.TryGetProperty("text", out var tEl) && tEl.ValueKind == JsonValueKind.String)
                    {
                        textParts.Add(tEl.GetString() ?? "");
                    }
                }
                return string.Join("", textParts);
            }
        }
        return string.Empty;
    }

    private static (string CleanReply, List<string> Suggestions) ExtractQuickReplies(
        string rawReply,
        QueryIntent intent,
        List<IndexedProduct> selectedProducts)
    {
        var suggestions = new List<string>();
        var match = QuickRepliesTagRegex().Match(rawReply);
        var clean = rawReply;

        if (match.Success)
        {
            clean = QuickRepliesTagRegex().Replace(rawReply, "").Trim();
            suggestions = match.Groups[1].Value
                .Split('|', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Where(s => s.Length is > 2 and <= 60)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Take(3)
                .ToList();
        }

        if (suggestions.Count == 0)
        {
            if (intent.IsBroadConsultative)
            {
                suggestions =
                [
                    "Gaming & Đồ họa 30–50 triệu",
                    "Học tập / Văn phòng mỏng nhẹ",
                    "Điện thoại chụp đẹp, pin trâu"
                ];
            }
            else if (selectedProducts.Count >= 2)
            {
                suggestions =
                [
                    "So sánh 2 mẫu đầu chi tiết CPU/GPU",
                    "Có mã giảm giá nào áp dụng được?",
                    "Xem mẫu giá mềm hơn một chút"
                ];
            }
        }

        return (clean, suggestions);
    }

    private static (string CompanyMd, string BenchmarkMd) LoadKnowledgeDocuments()
    {
        string[] candidateDirs =
        [
            Path.Combine(AppContext.BaseDirectory, "Knowledge"),
            Path.Combine(Directory.GetCurrentDirectory(), "Knowledge")
        ];

        string ReadFile(string name)
        {
            foreach (var dir in candidateDirs)
            {
                var fp = Path.Combine(dir, name);
                if (File.Exists(fp))
                {
                    return File.ReadAllText(fp, Encoding.UTF8);
                }
            }
            return string.Empty;
        }

        return (ReadFile("sendino-dong-thap.md"), ReadFile("hardware-benchmarks.md"));
    }

    private static string? SanitizeForContextNullable(string? text, bool storeMode) =>
        text is null ? null : SanitizeForContext(text, storeMode);

    private static string SanitizeForContext(string text, bool storeMode)
    {
        if (string.IsNullOrWhiteSpace(text)) return text;
        var res = BrandPhraseRegex().Replace(text, storeMode ? "SENDINO Đồng Tháp" : "");
        res = SingleForbiddenBrandRegex().Replace(res, storeMode ? "SENDINO" : "");
        return Regex.Replace(res, @"\s{2,}", " ").Trim();
    }

    private static string SanitizeOutputProse(string markdown, bool isBrandStoreReplacement)
    {
        if (string.IsNullOrWhiteSpace(markdown)) return markdown;

        // Giữ nguyên URL bên trong [label](url), chỉ lọc nhãn và phần văn bản hiển thị
        var placeholders = new List<(string Token, string OriginalUrl)>();
        var protectedText = MarkdownLinkRegex().Replace(markdown, m =>
        {
            var label = SanitizeForContext(m.Groups[1].Value, isBrandStoreReplacement);
            if (string.IsNullOrWhiteSpace(label)) label = "Xem sản phẩm";
            var token = $"__MD_URL_{placeholders.Count}__";
            placeholders.Add((token, m.Groups[2].Value));
            return $"[{label}]({token})";
        });

        protectedText = BrandPhraseRegex().Replace(protectedText, "SENDINO Đồng Tháp");
        protectedText = SingleForbiddenBrandRegex().Replace(protectedText, "SENDINO");
        protectedText = Regex.Replace(protectedText, @"[ ]{2,}", " ");

        foreach (var (token, origUrl) in placeholders)
        {
            protectedText = protectedText.Replace(token, origUrl, StringComparison.Ordinal);
        }

        return protectedText.Trim();
    }

    private static string FormatVnd(decimal value) =>
        string.Format(ViCulture, "{0:N0} ₫", value);

    private static string FoldText(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return string.Empty;
        var replaced = input.Replace('đ', 'd').Replace('Đ', 'D').Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(replaced.Length);
        foreach (var ch in replaced)
        {
            var uc = CharUnicodeInfo.GetUnicodeCategory(ch);
            if (uc != UnicodeCategory.NonSpacingMark)
            {
                sb.Append(char.ToLowerInvariant(ch));
            }
        }
        return sb.ToString().Normalize(NormalizationForm.FormC);
    }

    private enum UseCaseKind
    {
        Gaming,
        CreatorAiDev,
        OfficePortable,
        CameraBattery,
        PcBuild
    }

    private sealed record IndexedProduct(
        int Id,
        string Slug,
        string Name,
        string CategorySlug,
        string ModelCode,
        string Tagline,
        string ThumbnailUrl,
        string Path,
        decimal? Price,
        decimal? OldPrice,
        string? DiscountLabel,
        StockStatus StockStatus,
        int StockQuantity,
        string StockStatusLabel,
        bool IsHot,
        bool IsFeatured,
        List<string> Specs,
        List<string> HighlightSpecs,
        string FoldedName,
        string FoldedSpecs,
        string FoldedMeta);

    private sealed record CategoryCountSummary(string CategorySlug, int Count, decimal MinPrice, decimal MaxPrice);

    private sealed record CatalogSnapshot(
        List<IndexedProduct> Products,
        List<ProductCategory> Categories,
        List<CategoryCountSummary> CategoryCounts,
        List<Coupon> Coupons,
        List<WarrantyPolicy> WarrantyPolicies,
        List<ServiceCenter> ServiceCenters,
        List<Dealer> Dealers,
        Dictionary<string, string> Settings,
        string CompanyKnowledgeMd,
        string HardwareBenchmarkMd);

    private sealed record QueryIntent(
        string RawQuery,
        string FoldedQuery,
        decimal? MinPrice,
        decimal? MaxPrice,
        List<string> CategoryHints,
        List<UseCaseKind> UseCases,
        bool IsComparison,
        bool IsBroadConsultative,
        bool PreferCheapest,
        bool PreferFlagship,
        bool PreferPromo,
        bool WantWarranty,
        bool WantDealers,
        bool WantCompanyInfo,
        bool WantHardwareBench,
        List<string> Clauses,
        List<string> AllTokens);
}
