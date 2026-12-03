FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

COPY backend/src/ backend/src/

RUN dotnet restore backend/src/QuanLyTinDung.Api/QuanLyTinDung.Api.csproj
RUN dotnet publish backend/src/QuanLyTinDung.Api/QuanLyTinDung.Api.csproj \
    --configuration Release \
    --output /app/publish \
    --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app

COPY --from=build /app/publish .
ENV ASPNETCORE_URLS=http://+:10000
EXPOSE 10000

ENTRYPOINT ["dotnet", "QuanLyTinDung.Api.dll"]