from django.urls import path
from .views import chat, generate_pdf

urlpatterns = [
    path("chat", chat),
    path("generate-pdf", generate_pdf),
]