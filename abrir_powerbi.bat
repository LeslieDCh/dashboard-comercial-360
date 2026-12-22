@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Prepara los datos si faltan, apunta el modelo a esta carpeta y abre el proyecto en Power BI Desktop.
if not exist "data\modelo\ventas.csv" (
  python pipeline\preparar.py || goto error
)
python powerbi\generar_pbip.py || goto error
start "" "powerbi\DashboardComercial.pbip"
echo.
echo Power BI Desktop se esta abriendo. Para cargar los datos: Inicio ^> Actualizar.
timeout /t 8 >nul
exit /b 0
:error
echo.
echo No se pudo preparar el proyecto. Revisa que Python 3.11+ y duckdb esten instalados: pip install -r requirements.txt
pause
exit /b 1
