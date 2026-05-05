from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.http import FileResponse
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet
from io import BytesIO
from groq import Groq

client = Groq()

SYSTEM_PROMPT = "You are WandrAI..."

# ─── CHAT API ─────────────────────────────────────────
@api_view(["POST"])
def chat(request):
    user_message = request.data.get("message", "")
    history = request.data.get("history", [])

    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    for msg in history:
        messages.append(msg)

    messages.append({"role": "user", "content": user_message})

    completion = client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=messages,
    )

    reply = completion.choices[0].message.content
    return Response({"reply": reply})


# ─── PDF GENERATION API ─────────────────────────────────
@api_view(["POST"])
def generate_pdf(request):
    messages = request.data.get("messages", [])

    # get only last bot message
    itinerary = next((m["text"] for m in reversed(messages) if m["role"] == "bot"), None)

    if not itinerary:
        return Response({"error": "No itinerary found"}, status=400)

    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer)

    styles = getSampleStyleSheet()
    story = []

    for line in itinerary.split("\n"):
        story.append(Paragraph(line, styles["Normal"]))
        story.append(Spacer(1, 10))

    doc.build(story)

    buffer.seek(0)
    return FileResponse(buffer, as_attachment=True, filename="itinerary.pdf")