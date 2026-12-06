using System.ComponentModel.DataAnnotations;

namespace RogAdmin.Application.Dtos.Public;

public sealed record ChatHistoryMessageDto(string Role, string Text);

public sealed class RagChatRequest
{
    [Required(ErrorMessage = "Vui lòng nhập nội dung câu hỏi.")]
    [MaxLength(1500, ErrorMessage = "Câu hỏi tối đa 1500 ký tự.")]
    public string Message { get; set; } = string.Empty;

    public List<ChatHistoryMessageDto>? History { get; set; }
}

public sealed record RagMatchedProductDto(
    string Slug,
    string Name,
    string CategorySlug,
    decimal? Price,
    decimal? OldPrice,
    string? DiscountLabel,
    string StockStatus,
    int StockQuantity,
    string ThumbnailUrl,
    string BasePath,
    List<string> Highlights);

public sealed record RagChatResponse(
    string Reply,
    List<RagMatchedProductDto> MatchedProducts,
    List<string> SuggestedReplies,
    int TotalCatalogProducts,
    string Model);
