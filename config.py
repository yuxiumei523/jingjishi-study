"""初级经济师学习软件 - 配置文件"""
import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

class Config:
    # 数据库
    SQLALCHEMY_DATABASE_URI = f"sqlite:///{os.path.join(BASE_DIR, 'study.db')}"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SECRET_KEY = 'jingjishi-hr-2024-secret'

    # 题库数据目录
    DATA_DIR = os.path.join(BASE_DIR, 'data')

    # 题库文件
    QUESTION_FILES = {
        'economics_basic': 'economics_basic.json',
        'hr_professional': 'hr_professional.json',
        'exam_papers': 'exam_papers.json',
    }

    # 教材文件
    TEXTBOOK_FILE = 'textbook.json'

    # 模拟考试配置
    EXAM_DURATION = 90 * 60  # 90分钟，单位秒
    EXAM_SINGLE_COUNT = 50    # 单选题数量
    EXAM_MULTI_COUNT = 20    # 多选题数量
