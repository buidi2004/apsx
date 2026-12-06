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
/// Dịch vụ Chatbot RAG đọc trực tiếp toàn bộ catalog sản phẩm, thông số kỹ thuật,
/// giá bán, tồn kho, mã giảm giá, đại lý và trung tâm bảo hành từ DB qua IMemoryCache,
/// sau đó gọi Google Gemini API để tư vấn và so sánh cấu hình chính xác.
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
        "dien", "thoai", "laptop", "may", "tinh", "trau", "ngon", "khoe"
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
        var replyText = await CallGeminiAsync(apiKey, model, rawMessage, request.History, contextPrompt, ct);

        var matchedDtos = hasProductMatch
            ? selectedProducts
                .Take(6)
                .Select(p => new RagMatchedProductDto(
                    p.Slug,
                    p.Name,
                    p.CategorySlug,
                    p.Price,
                    p.OldPrice,
                    p.DiscountLabel,
                    p.StockStatusLabel,
                    p.StockQuantity,
                    p.ThumbnailUrl,
                    p.Path,
                    p.HighlightSpecs))
                .ToList()
            : new List<RagMatchedProductDto>();

        return new RagChatResponse(
            replyText,
            matchedDtos,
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

        var indexedProducts = rawProducts
            .Select(BuildIndexedProduct)
            .ToList();

        var categoryCounts = indexedProducts
            .GroupBy(p => p.CategorySlug)
            .Select(g => new CategoryCountSummary(
                g.Key,
                g.Count(),
                g.Where(x => x.Price is > 0).Select(x => x.Price!.Value).DefaultIfEmpty(0).Min(),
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
            settings);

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

        // Nếu câu hỏi hiện tại ngắn / hỏi nối tiếp ("con đầu tiên", "so với máy đó", "pin sao"), ghép thêm ngữ cảnh 2 tin gần nhất
        var contextCombined = message;
        if (history is { Count: > 0 })
        {
            var recent = string.Join(" ", history.TakeLast(3).Select(h => h.Text));
            if (folded.Length < 45 || folded.Contains("con do") || folded.Contains("may do") || folded.Contains("thu "))
            {
                contextCombined = $"{message} {recent}";
            }
        }
        var foldedFull = FoldText(contextCombined);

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

        var categoryHints = DetectCategoryHints(foldedFull);
        var isComparison = folded.Contains("so sanh") || folded.Contains(" vs ") || folded.Contains("khac gi") || folded.Contains("nen chon");
        var preferCheapest = folded.Contains("re nhat") || folded.Contains("gia thap") || folded.Contains("tiet kiem");
        var preferFlagship = folded.Contains("manh nhat") || folded.Contains("dat nhat") || folded.Contains("cao cap nhat") || folded.Contains("flagship") || folded.Contains("khung nhat");
        var preferPromo = folded.Contains("giam gia") || folded.Contains("khuyen mai") || folded.Contains("sale") || folded.Contains("voucher") || folded.Contains("ma giam");
        var wantsWarranty = folded.Contains("bao hanh") || folded.Contains("sua chua") || folded.Contains("trung tam");
        var wantsDealers = folded.Contains("dai ly") || folded.Contains("mua o dau") || folded.Contains("cua hang") || folded.Contains("showroom");

        // Tách vế để so sánh nhiều sản phẩm ("So sánh SCAR 18 và Zephyrus G16")
        var clauses = SplitComparisonClauses(folded);
        var allTokens = TokenizeMeaningful(foldedFull);

        return new QueryIntent(
            message,
            folded,
            minPrice,
            maxPrice,
            categoryHints,
            isComparison,
            preferCheapest,
            preferFlagship,
            preferPromo,
            wantsWarranty,
            wantsDealers,
            clauses,
            allTokens);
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

        var parts = cleaned.Split('|', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(p => TokenizeMeaningful(p).Count > 0)
            .Take(4)
            .ToList();

        return parts;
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

        // 1. Nếu là câu hỏi thuần bảo hành / đại lý / mã giảm giá (không hỏi danh mục, giá hay tên máy cụ thể) -> không đính kèm thẻ sản phẩm thừa
        var onlyServiceQuery = (intent.WantWarranty || intent.WantDealers || intent.PreferPromo)
            && !intent.IsComparison
            && intent.CategoryHints.Count == 0
            && intent.MinPrice == null
            && intent.MaxPrice == null
            && !snapshot.Products.Any(p => intent.AllTokens.Any(t => p.FoldedName.Contains(t, StringComparison.Ordinal)));

        if (onlyServiceQuery)
        {
            hasProductMatch = false;
            return selected;
        }

        hasProductMatch = true;

        // 2. Nếu là câu hỏi so sánh có >= 2 vế rõ ràng (vd "SCAR 18" vs "Zephyrus G16"), lấy top cho từng vế trước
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

        // 3. Lọc theo danh mục + ngân sách (nếu người dùng chỉ định tầm giá, ưu tiên tuyệt đối máy nằm đúng tầm giá trước)
        var candidates = snapshot.Products.AsEnumerable();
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
                p.Price is > 0
                && (intent.MinPrice == null || p.Price.Value >= intent.MinPrice.Value)
                && (intent.MaxPrice == null || p.Price.Value <= intent.MaxPrice.Value)).ToList();

            if (inBudget.Count > 0)
            {
                candidates = inBudget;
            }
        }

        var scored = candidates
            .Select(p => new { Product = p, Score = ScoreProduct(p, intent, intent.FoldedQuery, intent.AllTokens) })
            .ToList();

        IEnumerable<IndexedProduct> ranked;
        if (intent.PreferCheapest)
        {
            ranked = scored
                .Where(x => x.Product.Price is > 0)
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
        else if (intent.MinPrice != null || intent.MaxPrice != null)
        {
            // Khi lọc theo tầm giá: ưu tiên sản phẩm khớp spec/từ khóa, có bảng specs đầy đủ và cấu hình cao trong tầm giá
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

        // 1. Lọc / ưu tiên theo danh mục
        if (intent.CategoryHints.Count > 0)
        {
            if (intent.CategoryHints.Contains(p.CategorySlug, StringComparer.OrdinalIgnoreCase))
            {
                score += 22;
            }
            else if (tokens.Count == 0 || intent.MinPrice != null || intent.MaxPrice != null)
            {
                // Nếu khách chỉ hỏi theo danh mục + ngân sách (vd "laptop dưới 30 triệu") thì không lấy điện thoại
                score -= 40;
            }
        }

        // 2. Lọc / ưu tiên theo tầm giá
        if (intent.MinPrice != null || intent.MaxPrice != null)
        {
            if (p.Price is null or <= 0)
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

        // 3. Khuyến mãi
        if (intent.PreferPromo)
        {
            var hasDiscount = (p.OldPrice != null && p.Price != null && p.OldPrice > p.Price)
                              || !string.IsNullOrWhiteSpace(p.DiscountLabel);
            if (hasDiscount) score += 18;
        }

        // 4. Khớp cụm từ nguyên vẹn trong tên sản phẩm
        if (clauseFolded.Length >= 4 && p.FoldedName.Contains(clauseFolded, StringComparison.Ordinal))
        {
            score += 90;
        }

        // 5. Khớp từng token trong Tên / ModelCode / Thông số CPU-GPU-RAM / Tagline
        int nameHits = 0;
        int specHits = 0;
        foreach (var tok in tokens)
        {
            var inName = p.FoldedName.Contains(tok, StringComparison.Ordinal);
            var inSpec = p.FoldedSpecs.Contains(tok, StringComparison.Ordinal);
            var inMeta = p.FoldedMeta.Contains(tok, StringComparison.Ordinal);

            if (inName)
            {
                nameHits++;
                // Token chữ+số (vd rtx5090, 5090, 18, 16, gu605, s25, a19) rất đặc hiệu -> trọng số cao hơn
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

        // Ưu tiên sản phẩm có bảng specs đầy đủ & còn hàng khi điểm ngang nhau
        if (p.Specs.Count > 0 && score > 0) score += 4;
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
        sb.AppendLine($"[TONG_QUAN_KHO_HANG]");
        sb.AppendLine($"Tong so san pham dang ban trong DB: {snapshot.Products.Count}");
        foreach (var c in snapshot.CategoryCounts)
        {
            var minStr = c.MinPrice > 0 ? FormatVnd(c.MinPrice) : "N/A";
            var maxStr = c.MaxPrice > 0 ? FormatVnd(c.MaxPrice) : "N/A";
            sb.AppendLine($"- Danh muc '{c.CategorySlug}': {c.Count} san pham (gia tu {minStr} den {maxStr})");
        }

        if (snapshot.Settings.Count > 0)
        {
            sb.AppendLine("\n[THONG_TIN_CUA_HANG]");
            foreach (var kv in snapshot.Settings)
            {
                sb.AppendLine($"- {kv.Key}: {kv.Value}");
            }
        }

        sb.AppendLine("\n[SAN_PHAM_PHU_HOP_NHAT_TU_DB]");
        foreach (var p in selectedProducts)
        {
            sb.AppendLine($"### {p.Name}");
            sb.AppendLine($"- Path: {p.Path}");
            sb.AppendLine($"- CategorySlug: {p.CategorySlug} | ModelCode: {p.ModelCode}");
            if (p.Price is > 0)
            {
                sb.Append($"- Gia ban: {FormatVnd(p.Price.Value)}");
                if (p.OldPrice is > 0 && p.OldPrice > p.Price)
                {
                    sb.Append($" | Gia cu: {FormatVnd(p.OldPrice.Value)}");
                }
                if (!string.IsNullOrWhiteSpace(p.DiscountLabel))
                {
                    sb.Append($" | Khuyen mai: {p.DiscountLabel}");
                }
                sb.AppendLine();
            }
            else
            {
                sb.AppendLine("- Gia ban: Chua cap nhat gia");
            }
            sb.AppendLine($"- Tinh trang: {p.StockStatusLabel}");
            if (!string.IsNullOrWhiteSpace(p.Tagline))
            {
                sb.AppendLine($"- Mo ta ngan: {p.Tagline}");
            }
            if (p.Specs.Count > 0)
            {
                sb.AppendLine("- Thong so ky thuat (Specs tu DB):");
                foreach (var spec in p.Specs.Take(22))
                {
                    sb.AppendLine($"  * {spec}");
                }
            }
            else
            {
                sb.AppendLine("- Thong so ky thuat: Chua co bang Specs chi tiet trong DB (chi co ten/model/mo ta/gia o tren).");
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
                sb.AppendLine($"- Code: {cp.Code} | {cp.Title} | Giam {disc}{maxCap} | Don toi thieu {FormatVnd(cp.MinOrderValue)} | Con {Math.Max(0, cp.UsageLimit - cp.UsedCount)} luot");
            }
        }

        if (intent.WantWarranty)
        {
            if (snapshot.WarrantyPolicies.Count > 0)
            {
                sb.AppendLine("\n[CHINH_SACH_BAO_HANH]");
                foreach (var wp in snapshot.WarrantyPolicies)
                {
                    sb.AppendLine($"- {wp.Title}: {wp.Description}");
                }
            }
            if (snapshot.ServiceCenters.Count > 0)
            {
                sb.AppendLine("\n[TRUNG_TAM_BAO_HANH]");
                foreach (var sc in snapshot.ServiceCenters)
                {
                    sb.AppendLine($"- {sc.Name} ({sc.City}): {sc.Address} | DT: {sc.Phone} | Gio: {sc.OperatingHours}");
                }
            }
        }

        if (intent.WantDealers && snapshot.Dealers.Count > 0)
        {
            sb.AppendLine("\n[DAI_LY_CHINH_HANG]");
            foreach (var d in snapshot.Dealers)
            {
                sb.AppendLine($"- {d.Name} | Khu vuc: {d.CityCoverage} | {d.StoreCount} cua hang | Hotline: {d.Hotline} | Web: {d.WebsiteUrl}");
            }
        }

        sb.AppendLine("</DATABASE_CONTEXT>");
        return sb.ToString();
    }

    private async Task<string> CallGeminiAsync(
        string apiKey,
        string model,
        string userMessage,
        List<ChatHistoryMessageDto>? history,
        string databaseContext,
        CancellationToken ct)
    {
        const string systemPrompt = """
            Bạn là **ROG Omni AI** — trợ lý tư vấn bán hàng và chuyên gia phần cứng (CPU, GPU, RAM, Màn hình, Pin, Tản nhiệt) chính thức của cửa hàng **ĐỒNG THÁP DIVO / ROG Store VN**.

            QUY TẮC BẮT BUỘC VỀ SỐ LIỆU VÀ ĐỘ CHÍNH XÁC:
            1. Mọi con số về **tổng số lượng sản phẩm, giá bán, giá cũ, khuyến mãi, tồn kho, mã giảm giá, địa chỉ bảo hành, thông số kỹ thuật của sản phẩm cụ thể** PHẢI lấy **chính xác 100%** từ `<DATABASE_CONTEXT>` được cung cấp.
            2. **TUYỆT ĐỐI KHÔNG tự bịa giá, tên model, mã giảm giá hoặc thông số** không có trong `<DATABASE_CONTEXT>`. Nếu một sản phẩm trong DB chưa có dòng thông số nào đó (ví dụ mục Specs báo chưa cập nhật), hãy nói rõ là DB cửa hàng chưa cập nhật chi tiết mục đó thay vì đoán mò.
            3. Khi khách hỏi **so sánh 2 hoặc nhiều máy / điện thoại / CPU / GPU**:
               - Kẻ bảng Markdown đối chiếu từng thông số lấy từ DB (`Tiêu chí | Sản phẩm A | Sản phẩm B` gồm Giá bán, CPU/Chip, GPU, RAM, Lưu trữ, Màn hình, Pin, Tình trạng).
               - Phân tích chuyên sâu ưu/nhược điểm giữa các **CPU** (kiến trúc, số nhân/luồng, xung nhịp, NPU AI, tối ưu game/đồ họa/pin) và **GPU** (RTX 50/40 series, VRAM, TGP, Ray Tracing/DLSS hoặc GPU di động). Nếu nói về kiến thức hiệu năng chung của dòng CPU/GPU, hãy tách rõ phần thông số trích từ DB và phần đánh giá hiệu năng tham khảo.
               - Chốt gợi ý rõ ràng: nhu cầu nào nên chọn máy nào.
            4. Luôn gắn link nội bộ cho từng sản phẩm được nhắc tới theo đúng `Path` trong context, dạng Markdown: `[Tên sản phẩm](/vn/...)`.
            5. Trả lời bằng tiếng Việt tự nhiên, súc tích, rõ ý, ưu tiên gạch đầu dòng hoặc bảng so sánh dễ đọc trên khung chat nhỏ.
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

        var payload = new
        {
            systemInstruction = new { parts = new[] { new { text = systemPrompt } } },
            contents,
            generationConfig = new
            {
                temperature = 0.2,
                maxOutputTokens = 1800,
                thinkingConfig = new { thinkingBudget = 0 }
            }
        };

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
        if (doc.RootElement.TryGetProperty("candidates", out var cands)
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
                var combined = string.Join("", textParts).Trim();
                if (!string.IsNullOrWhiteSpace(combined))
                {
                    return combined;
                }
            }
        }

        return "Xin lỗi, mình chưa tổng hợp được câu trả lời cho câu hỏi này. Bạn thử nêu cụ thể hơn tên mẫu máy hoặc mức ngân sách nhé!";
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
        Dictionary<string, string> Settings);

    private sealed record QueryIntent(
        string RawQuery,
        string FoldedQuery,
        decimal? MinPrice,
        decimal? MaxPrice,
        List<string> CategoryHints,
        bool IsComparison,
        bool PreferCheapest,
        bool PreferFlagship,
        bool PreferPromo,
        bool WantWarranty,
        bool WantDealers,
        List<string> Clauses,
        List<string> AllTokens);
}
