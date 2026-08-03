#!/bin/bash
# 初级经济师学习软件 - 启动脚本 (Linux/Mac)

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

# 检查Python
if ! command -v python3 &> /dev/null; then
    echo "错误：未找到python3，请先安装Python 3"
    read -p "按回车键退出..."
    exit 1
fi

# 安装依赖（首次运行）
if [ ! -d "venv" ]; then
    echo "首次运行，正在安装依赖..."
    python3 -m venv venv
    source venv/bin/activate
    pip install -q flask flask-sqlalchemy
else
    source venv/bin/activate
fi

# 启动应用
echo "============================================"
echo "  初级经济师学习助手 - 人力资源方向"
echo "============================================"
echo "  正在启动服务..."
echo "  浏览器访问: http://localhost:5000"
echo "  按 Ctrl+C 停止服务"
echo "============================================"

# 尝试打开浏览器
if command -v xdg-open &> /dev/null; then
    (sleep 2 && xdg-open http://localhost:5000) &
elif command -v open &> /dev/null; then
    (sleep 2 && open http://localhost:5000) &
fi

python3 app.py
