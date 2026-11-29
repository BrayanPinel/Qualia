using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Qualia.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AgregarIdiomaACampana : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "idioma",
                schema: "qualia",
                table: "campana",
                type: "character varying(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "es");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "idioma",
                schema: "qualia",
                table: "campana");
        }
    }
}
