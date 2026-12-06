using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using RogAdmin.Application.Dtos.Public;
using RogAdmin.Application.Exceptions;
using RogAdmin.Application.Interfaces;

namespace RogAdmin.Api.Controllers.Public;

[ApiController]
[Route("api/public/chat")]
public class ChatController(
    IChatRagService chatRagService,
    IMessageBroker? broker = null) : ControllerBase
{
    private static readonly JsonSerializerOptions CamelJson = new(JsonSerializerDefaults.Web);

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

    /// <summary>
    /// Chatbot AI Streaming (Server-Sent Events) giảm độ trễ phản hồi chữ đầu tiên.
    /// POST /api/public/chat/stream
    /// </summary>
    [HttpPost("stream")]
    [AllowAnonymous]
    [EnableRateLimiting("chat")]
    public async Task AskStream(
        [FromBody] RagChatRequest request,
        CancellationToken ct = default)
    {
        Response.StatusCode = StatusCodes.Status200OK;
        Response.ContentType = "text/event-stream; charset=utf-8";
        Response.Headers.CacheControl = "no-cache";
        Response.Headers["X-Accel-Buffering"] = "no";

        async Task WriteEventAsync(string eventName, object data, CancellationToken token)
        {
            var payload = $"event: {eventName}\ndata: {JsonSerializer.Serialize(data, CamelJson)}\n\n";
            await Response.WriteAsync(payload, token);
            await Response.Body.FlushAsync(token);
        }

        try
        {
            var response = await chatRagService.StreamAskAsync(
                request,
                async delta => await WriteEventAsync("chunk", new { delta }, ct),
                ct);

            await WriteEventAsync("done", response, ct);

            if (broker is not null && !string.IsNullOrWhiteSpace(request.Message))
            {
                await broker.PublishAsync(
                    BrokerTopics.ChatAsked,
                    response.Model,
                    new
                    {
                        QuestionPreview = request.Message.Length > 80 ? request.Message[..80] : request.Message,
                        response.Model,
                        Stream = true,
                        MatchedProductsCount = response.MatchedProducts.Count
                    },
                    CancellationToken.None);
            }
        }
        catch (AppException ex)
        {
            await WriteEventAsync("error", new { message = ex.Message, statusCode = ex.StatusCode }, CancellationToken.None);
        }
        catch (OperationCanceledException)
        {
            // Client ngắt kết nối
        }
        catch (Exception)
        {
            await WriteEventAsync("error", new { message = "Trợ lý AI tạm bận, vui lòng thử lại." }, CancellationToken.None);
        }
    }
}
