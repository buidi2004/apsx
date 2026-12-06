using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using RogAdmin.Application.Dtos.Public;
using RogAdmin.Application.Interfaces;

namespace RogAdmin.Api.Controllers.Public;

[ApiController]
[Route("api/public/chat")]
public class ChatController(
    IChatRagService chatRagService,
    IMessageBroker? broker = null) : ControllerBase
{
    /// <summary>
    /// Chatbot AI tư vấn & so sánh cấu hình sản phẩm từ DB thật (Hybrid RAG + Gemini).
    /// POST /api/public/chat
    /// </summary>
    [HttpPost]
    [AllowAnonymous]
    [EnableRateLimiting("chat")]
    public async Task<ActionResult<RagChatResponse>> Ask(
        [FromBody] RagChatRequest request,
        CancellationToken ct = default)
    {
        var response = await chatRagService.AskAsync(request, ct);
        if (broker is not null && !string.IsNullOrWhiteSpace(request.Message))
        {
            await broker.PublishAsync(
                BrokerTopics.ChatAsked,
                response.Model,
                new
                {
                    QuestionPreview = request.Message.Length > 80 ? request.Message[..80] : request.Message,
                    response.Model,
                    MatchedProductsCount = response.MatchedProducts.Count,
                    response.TotalCatalogProducts
                },
                ct);
        }
        return Ok(response);
    }
}
