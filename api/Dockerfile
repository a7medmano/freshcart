FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src
COPY FreshCart.Api.csproj ./
RUN dotnet restore FreshCart.Api.csproj
COPY . ./
RUN dotnet publish FreshCart.Api.csproj -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish ./
ENV ASPNETCORE_ENVIRONMENT=Production
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "FreshCart.Api.dll"]
