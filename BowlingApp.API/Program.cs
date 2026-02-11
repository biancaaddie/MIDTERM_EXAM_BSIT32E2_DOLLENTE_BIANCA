using BowlingApp.API.Data;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Add services
builder.Services.AddControllers();

builder.Services.AddDbContext<BowlingContext>(options =>
    options.UseSqlite(
        builder.Configuration.GetConnectionString("DefaultConnection")
        ?? "Data Source=bowling.db"
    )
);

// ? Allow ANY localhost port (5173, 5174, etc.)
builder.Services.AddCors(options =>
{
    options.AddPolicy("Vite", policy =>
    {
        policy
            .SetIsOriginAllowed(origin =>
                origin.StartsWith("http://localhost:")
                || origin.StartsWith("https://localhost:")
            )
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// Optional: comment out if HTTPS causes issues
// app.UseHttpsRedirection();

// ? Must be BEFORE Authorization
app.UseCors("Vite");

app.UseAuthorization();

app.MapControllers();

app.Run();