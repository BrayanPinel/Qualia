using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Qualia.Infrastructure.Persistence.Migrations
{
    /// Disputar es un derecho del agente en cualquier plan: la función DISPUTAS deja de venderse por plan.
    public partial class QuitarFuncionDisputasDePlanes : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                schema: "qualia",
                table: "funcion_plan",
                keyColumns: new[] { "codigo_funcion", "plan_id" },
                keyValues: new object[] { "DISPUTAS", new Guid("10000000-0000-4000-8000-000000000002") });

            migrationBuilder.DeleteData(
                schema: "qualia",
                table: "funcion_plan",
                keyColumns: new[] { "codigo_funcion", "plan_id" },
                keyValues: new object[] { "DISPUTAS", new Guid("10000000-0000-4000-8000-000000000003") });
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                schema: "qualia",
                table: "funcion_plan",
                columns: new[] { "codigo_funcion", "plan_id" },
                values: new object[,]
                {
                    { "DISPUTAS", new Guid("10000000-0000-4000-8000-000000000002") },
                    { "DISPUTAS", new Guid("10000000-0000-4000-8000-000000000003") }
                });
        }
    }
}
