from django.urls import path
from center import views

urlpatterns = [
    path("api/catalog/", views.catalog),
    path("api/public/<str:action>/", views.public),
    path("api/dashboard/", views.dashboard),
    path("api/<str:kind>/", views.resource),
    path("api/<str:kind>/<int:pk>/", views.resource),
]
