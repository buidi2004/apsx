using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace RogAdmin.Api.Controllers.Admin;

public class UploadMediaRequest
{
    public IFormFile? File { get; set; }
}

[ApiController]
[Route("api/admin/media")]
[Authorize(Roles = "Admin,Editor")]
public partial class MediaController(
    IWebHostEnvironment env,
    IConfiguration configuration,
    ILogger<MediaController> logger) : ControllerBase
{
    private static readonly HttpClient StorageHttp = new()
    {
        Timeout = TimeSpan.FromSeconds(30)
    };

    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"
    };

    [GeneratedRegex(@"postgres(?:ql)?://postgres\.([a-z0-9]+):", RegexOptions.IgnoreCase)]
    private static partial Regex SupabasePoolerUserRegex();

    private (bool Enabled, string Url, string ServiceKey, string Bucket) GetSupabaseStorageConfig()
    {
        var serviceKey = (configuration["Supabase:ServiceKey"]
            ?? configuration["SUPABASE_SERVICE_KEY"]
            ?? "").Trim();

        var url = (configuration["Supabase:Url"]
            ?? configuration["SUPABASE_URL"]
            ?? "").Trim().TrimEnd('/');

        // Nếu chỉ cấu hình DATABASE_URL của Supabase Pooler (postgres.<ref>) + SUPABASE_SERVICE_KEY thì tự suy ra Project URL
        if (string.IsNullOrWhiteSpace(url))
        {
            var dbUrl = configuration["DATABASE_URL"]
                ?? configuration.GetConnectionString("Postgres")
                ?? configuration.GetConnectionString("PostgreSql")
                ?? "";
            var match = SupabasePoolerUserRegex().Match(dbUrl);
            if (match.Success)
            {
                url = $"https://{match.Groups[1].Value}.supabase.co";
            }
        }

        var bucket = (configuration["Supabase:Bucket"]
            ?? configuration["SUPABASE_BUCKET"]
            ?? "media").Trim();
        if (string.IsNullOrWhiteSpace(bucket))
        {
            bucket = "media";
        }

        var enabled = !string.IsNullOrWhiteSpace(url) && !string.IsNullOrWhiteSpace(serviceKey);
        return (enabled, url, serviceKey, bucket);
    }

    private static string GetMimeType(string ext) => ext switch
    {
        ".jpg" or ".jpeg" => "image/jpeg",
        ".png" => "image/png",
        ".webp" => "image/webp",
        ".gif" => "image/gif",
        ".avif" => "image/avif",
        _ => "application/octet-stream"
    };

    /// <summary>Kiểm tra header tệp có đúng là ảnh raster tương ứng đuôi mở rộng.</summary>
    private static bool MatchesSignature(string ext, ReadOnlySpan<byte> h)
    {
        if (h.Length < 12) return false;
        return ext switch
        {
            ".jpg" or ".jpeg" => h[0] == 0xFF && h[1] == 0xD8 && h[2] == 0xFF,
            ".png" => h[0] == 0x89 && h[1] == 0x50 && h[2] == 0x4E && h[3] == 0x47,
            ".gif" => h[0] == 0x47 && h[1] == 0x49 && h[2] == 0x46 && h[3] == 0x38,
            ".webp" => h[0] == 0x52 && h[1] == 0x49 && h[2] == 0x46 && h[3] == 0x46
                        && h[8] == 0x57 && h[9] == 0x45 && h[10] == 0x42 && h[11] == 0x50,
            ".avif" => h[4] == 0x66 && h[5] == 0x74 && h[6] == 0x79 && h[7] == 0x70
                        && h[8] == 0x61 && h[9] == 0x76 && h[10] == 0x69 && (h[11] == 0x66 || h[11] == 0x73),
            _ => false
        };
    }

    /// <summary>
    /// Tải lên tệp hình ảnh cho sản phẩm, bài viết, banner hero, v.v.
    /// POST /api/admin/media/upload
    /// </summary>
    [HttpPost("upload")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> UploadImage([FromForm] UploadMediaRequest request, CancellationToken ct = default)
    {
        var file = request.File;
        if (file == null || file.Length == 0)
            return BadRequest(new { message = "Vui lòng chọn một tệp hình ảnh hợp lệ" });

        if (file.Length > 10 * 1024 * 1024)
            return BadRequest(new { message = "Dung lượng ảnh tối đa là 10 MB" });

        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!AllowedExtensions.Contains(ext))
            return BadRequest(new { message = $"Định dạng ảnh '{ext}' không được hỗ trợ. Chỉ chấp nhận JPG, PNG, WEBP, GIF, AVIF." });

        // Kiểm tra chữ ký tệp (magic bytes) — không tin phần mở rộng do client gửi lên.
        await using (var probe = file.OpenReadStream())
        {
            var header = new byte[12];
            var read = await probe.ReadAsync(header.AsMemory(0, header.Length), ct);
            if (!MatchesSignature(ext, header.AsSpan(0, read)))
                return BadRequest(new { message = "Nội dung tệp không khớp với định dạng ảnh." });
        }

        var fileName = $"{DateTime.UtcNow:yyyyMMdd_HHmmss}_{Guid.NewGuid().ToString("N")[..8]}{ext}";
        var sb = GetSupabaseStorageConfig();

        if (sb.Enabled)
        {
            var uploadEndpoint = $"{sb.Url}/storage/v1/object/{Uri.EscapeDataString(sb.Bucket)}/{Uri.EscapeDataString(fileName)}";
            await using var stream = file.OpenReadStream();
            using var content = new StreamContent(stream);
            content.Headers.ContentType = new MediaTypeHeaderValue(GetMimeType(ext));

            using var msg = new HttpRequestMessage(HttpMethod.Post, uploadEndpoint) { Content = content };
            msg.Headers.Authorization = new AuthenticationHeaderValue("Bearer", sb.ServiceKey);
            msg.Headers.Add("apikey", sb.ServiceKey);
            msg.Headers.Add("x-upsert", "true");

            using var resp = await StorageHttp.SendAsync(msg, ct);
            if (!resp.IsSuccessStatusCode)
            {
                var errBody = await resp.Content.ReadAsStringAsync(ct);
                logger.LogError("Supabase Storage upload failed ({Status}): {Body}", resp.StatusCode, errBody);
                return StatusCode(502, new
                {
                    message = $"Upload ảnh lên Supabase Storage thất bại ({(int)resp.StatusCode}). Kiểm tra bucket '{sb.Bucket}' và SUPABASE_SERVICE_KEY."
                });
            }

            var publicUrl = $"{sb.Url}/storage/v1/object/public/{Uri.EscapeDataString(sb.Bucket)}/{Uri.EscapeDataString(fileName)}";
            return Ok(new
            {
                url = publicUrl,
                fileName,
                originalName = file.FileName,
                size = file.Length,
                message = "Tải ảnh lên Supabase Storage thành công"
            });
        }

        var uploadsFolder = Path.Combine(env.WebRootPath ?? Path.Combine(AppContext.BaseDirectory, "wwwroot"), "uploads");
        if (!Directory.Exists(uploadsFolder))
        {
            Directory.CreateDirectory(uploadsFolder);
        }

        var filePath = Path.Combine(uploadsFolder, fileName);
        await using (var stream = new FileStream(filePath, FileMode.Create))
        {
            await file.CopyToAsync(stream, ct);
        }

        var relativeUrl = $"/uploads/{fileName}";
        return Ok(new
        {
            url = relativeUrl,
            fileName,
            originalName = file.FileName,
            size = file.Length,
            message = "Tải ảnh lên thành công"
        });
    }

    /// <summary>Danh sách tệp hình ảnh đã tải lên.</summary>
    [HttpGet]
    public async Task<IActionResult> GetUploadedMedia(CancellationToken ct = default)
    {
        var sb = GetSupabaseStorageConfig();
        if (sb.Enabled)
        {
            var listEndpoint = $"{sb.Url}/storage/v1/object/list/{Uri.EscapeDataString(sb.Bucket)}";
            var payload = JsonSerializer.Serialize(new
            {
                prefix = "",
                limit = 100,
                offset = 0,
                sortBy = new { column = "created_at", order = "desc" }
            });

            using var msg = new HttpRequestMessage(HttpMethod.Post, listEndpoint)
            {
                Content = new StringContent(payload, Encoding.UTF8, "application/json")
            };
            msg.Headers.Authorization = new AuthenticationHeaderValue("Bearer", sb.ServiceKey);
            msg.Headers.Add("apikey", sb.ServiceKey);

            using var resp = await StorageHttp.SendAsync(msg, ct);
            if (!resp.IsSuccessStatusCode)
            {
                var errBody = await resp.Content.ReadAsStringAsync(ct);
                logger.LogWarning("Supabase Storage list failed ({Status}): {Body}", resp.StatusCode, errBody);
                return Ok(Array.Empty<object>());
            }

            var json = await resp.Content.ReadAsStringAsync(ct);
            using var doc = JsonDocument.Parse(json);
            var list = new List<object>();

            if (doc.RootElement.ValueKind == JsonValueKind.Array)
            {
                foreach (var item in doc.RootElement.EnumerateArray())
                {
                    var name = item.TryGetProperty("name", out var nEl) ? nEl.GetString() : null;
                    if (string.IsNullOrWhiteSpace(name) || name == ".emptyFolderPlaceholder")
                        continue;

                    var ext = Path.GetExtension(name);
                    if (!AllowedExtensions.Contains(ext))
                        continue;

                    long size = 0;
                    if (item.TryGetProperty("metadata", out var metaEl)
                        && metaEl.ValueKind == JsonValueKind.Object
                        && metaEl.TryGetProperty("size", out var sEl)
                        && sEl.TryGetInt64(out var parsedSize))
                    {
                        size = parsedSize;
                    }

                    DateTime createdAt = DateTime.UtcNow;
                    if (item.TryGetProperty("created_at", out var cEl)
                        && cEl.ValueKind == JsonValueKind.String
                        && DateTime.TryParse(cEl.GetString(), out var dt))
                    {
                        createdAt = dt;
                    }

                    list.Add(new
                    {
                        fileName = name,
                        url = $"{sb.Url}/storage/v1/object/public/{Uri.EscapeDataString(sb.Bucket)}/{Uri.EscapeDataString(name)}",
                        size,
                        createdAt
                    });
                }
            }

            return Ok(list);
        }

        var uploadsFolder = Path.Combine(env.WebRootPath ?? Path.Combine(AppContext.BaseDirectory, "wwwroot"), "uploads");
        if (!Directory.Exists(uploadsFolder))
        {
            return Ok(Array.Empty<object>());
        }

        var dirInfo = new DirectoryInfo(uploadsFolder);
        var files = dirInfo.GetFiles()
            .Where(f => AllowedExtensions.Contains(f.Extension))
            .OrderByDescending(f => f.CreationTimeUtc)
            .Select(f => new
            {
                fileName = f.Name,
                url = $"/uploads/{f.Name}",
                size = f.Length,
                createdAt = f.CreationTimeUtc
            })
            .Take(100)
            .ToList();

        return Ok(files);
    }

    /// <summary>Xóa tệp hình ảnh đã tải lên.</summary>
    [HttpDelete("{fileName}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteMedia(string fileName, CancellationToken ct = default)
    {
        var safeFileName = Path.GetFileName(fileName);
        if (string.IsNullOrWhiteSpace(safeFileName))
        {
            return BadRequest(new { message = "Tên tệp không hợp lệ" });
        }

        var sb = GetSupabaseStorageConfig();
        if (sb.Enabled)
        {
            var deleteEndpoint = $"{sb.Url}/storage/v1/object/{Uri.EscapeDataString(sb.Bucket)}/{Uri.EscapeDataString(safeFileName)}";
            using var msg = new HttpRequestMessage(HttpMethod.Delete, deleteEndpoint);
            msg.Headers.Authorization = new AuthenticationHeaderValue("Bearer", sb.ServiceKey);
            msg.Headers.Add("apikey", sb.ServiceKey);

            using var resp = await StorageHttp.SendAsync(msg, ct);
            if (resp.StatusCode == System.Net.HttpStatusCode.NotFound)
            {
                return NotFound(new { message = $"Không tìm thấy tệp {safeFileName}" });
            }
            if (!resp.IsSuccessStatusCode)
            {
                var errBody = await resp.Content.ReadAsStringAsync(ct);
                logger.LogError("Supabase Storage delete failed ({Status}): {Body}", resp.StatusCode, errBody);
                return StatusCode(502, new { message = $"Xóa ảnh trên Supabase Storage thất bại ({(int)resp.StatusCode})." });
            }

            return NoContent();
        }

        var uploadsFolder = Path.Combine(env.WebRootPath ?? Path.Combine(AppContext.BaseDirectory, "wwwroot"), "uploads");
        var filePath = Path.Combine(uploadsFolder, safeFileName);

        if (!System.IO.File.Exists(filePath))
        {
            return NotFound(new { message = $"Không tìm thấy tệp {safeFileName}" });
        }

        System.IO.File.Delete(filePath);
        return NoContent();
    }
}
