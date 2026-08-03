@echo off
chcp 65001 >nul
cd /d "%~dp0"

REM 检查Python
where python >nul 2>nul
if errorlevel 1 (
    echo 错误：未找到Python，请先安装Python 3
    pause
    exit /b 1
)

REM 首次运行安装依赖
if not exist "venv" (
    echo 首次运行，正在安装依赖...
    python -m venv venv
    call venv\Scripts\activate
    pip install flask flask-sqlalchemy
) else (
    call venv\Scripts\activate
)

echo ============================================
echo   初级经济师学习助手 - 人力资源方向
echo ============================================
echo   正在启动服务...
echo   浏览器访问: http://localhost:5000
echo   按 Ctrl+C 停止服务
echo ============================================

start http://localhost:5000
python app.py
pause
