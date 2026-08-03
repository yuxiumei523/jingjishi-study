"""初级经济师学习软件 - 数据库模型"""
import json
from datetime import datetime
from flask_sqlalchemy import SQLAlchemy
from config import Config

db = SQLAlchemy()


class Question(db.Model):
    """题目表"""
    __tablename__ = 'questions'
    id = db.Column(db.String(20), primary_key=True)
    subject = db.Column(db.String(50), nullable=False, index=True)  # 经济基础/人力资源
    chapter = db.Column(db.String(100), nullable=False, index=True)  # 章节
    section = db.Column(db.String(100))  # 小节
    type = db.Column(db.String(10), nullable=False)  # single/multi
    difficulty = db.Column(db.Integer, default=1)
    year = db.Column(db.String(10), default='')  # 真题年份
    stem = db.Column(db.Text, nullable=False)
    options = db.Column(db.Text, nullable=False)  # JSON字符串
    answer = db.Column(db.String(10), nullable=False)
    analysis = db.Column(db.Text, default='')
    knowledge_point = db.Column(db.String(200), default='')

    def to_dict(self):
        return {
            'id': self.id,
            'subject': self.subject,
            'chapter': self.chapter,
            'section': self.section or '',
            'type': self.type,
            'difficulty': self.difficulty,
            'year': self.year or '',
            'stem': self.stem,
            'options': json.loads(self.options),
            'answer': self.answer,
            'analysis': self.analysis or '',
            'knowledge_point': self.knowledge_point or ''
        }


class StudyRecord(db.Model):
    """学习记录表"""
    __tablename__ = 'study_records'
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    question_id = db.Column(db.String(20), db.ForeignKey('questions.id'), nullable=False, index=True)
    is_correct = db.Column(db.Boolean, default=False)
    user_answer = db.Column(db.String(20))
    created_at = db.Column(db.DateTime, default=datetime.now, index=True)

    question = db.relationship('Question', backref='records')


class WrongQuestion(db.Model):
    """错题本"""
    __tablename__ = 'wrong_questions'
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    question_id = db.Column(db.String(20), db.ForeignKey('questions.id'), nullable=False, index=True)
    wrong_count = db.Column(db.Integer, default=1)
    last_wrong_at = db.Column(db.DateTime, default=datetime.now)
    mastered = db.Column(db.Boolean, default=False)

    question = db.relationship('Question', backref='wrong_entries')


class Favorite(db.Model):
    """收藏表"""
    __tablename__ = 'favorites'
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    question_id = db.Column(db.String(20), db.ForeignKey('questions.id'), nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=datetime.now)

    question = db.relationship('Question', backref='fav_entries')


class ExamRecord(db.Model):
    """模拟考试记录"""
    __tablename__ = 'exam_records'
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    score = db.Column(db.Integer, nullable=False)
    total = db.Column(db.Integer, nullable=False)
    detail = db.Column(db.Text)  # JSON: 答题详情
    created_at = db.Column(db.DateTime, default=datetime.now)

    def to_dict(self):
        return {
            'id': self.id,
            'score': self.score,
            'total': self.total,
            'detail': json.loads(self.detail) if self.detail else {},
            'created_at': self.created_at.strftime('%Y-%m-%d %H:%M') if self.created_at else ''
        }


def init_db(app):
    """初始化数据库并导入题库"""
    app.config.from_object(Config)
    db.init_app(app)

    with app.app_context():
        db.create_all()

        # 如果题目表为空，导入题库
        if Question.query.count() == 0:
            _import_questions(app)


def _import_questions(app):
    """从JSON文件导入题目"""
    data_dir = app.config['DATA_DIR']

    # 导入经济基础题库
    eb_file = os.path.join(data_dir, 'economics_basic.json')
    if os.path.exists(eb_file):
        with open(eb_file, 'r', encoding='utf-8') as f:
            questions = json.load(f)
            for q in questions:
                _add_question(q)

    # 导入人力资源题库
    hr_file = os.path.join(data_dir, 'hr_professional.json')
    if os.path.exists(hr_file):
        with open(hr_file, 'r', encoding='utf-8') as f:
            questions = json.load(f)
            for q in questions:
                _add_question(q)

    # 导入真题
    exam_file = os.path.join(data_dir, 'exam_papers.json')
    if os.path.exists(exam_file):
        with open(exam_file, 'r', encoding='utf-8') as f:
            papers = json.load(f)
            for paper in papers:
                for q in paper.get('questions', []):
                    q_data = {
                        'id': q.get('id', f"{paper['year']}-{paper['subject']}-{q.get('stem', '')[:8]}"),
                        'subject': paper['subject'],
                        'chapter': f"{paper['year']}真题",
                        'section': '',
                        'type': q.get('type', 'single'),
                        'difficulty': 2,
                        'year': paper['year'],
                        'stem': q['stem'],
                        'options': q['options'],
                        'answer': q['answer'],
                        'analysis': q.get('analysis', ''),
                        'knowledge_point': q.get('knowledge_point', '')
                    }
                    _add_question(q_data, skip_dup=True)

    db.session.commit()


import os


def _add_question(q_data, skip_dup=False):
    """添加单个题目"""
    qid = q_data.get('id')
    if not qid:
        return

    if skip_dup and Question.query.get(qid):
        return

    if Question.query.get(qid):
        return

    options = q_data.get('options', {})
    if isinstance(options, str):
        options_str = options
    else:
        options_str = json.dumps(options, ensure_ascii=False)

    q = Question(
        id=qid,
        subject=q_data.get('subject', ''),
        chapter=q_data.get('chapter', ''),
        section=q_data.get('section', ''),
        type=q_data.get('type', 'single'),
        difficulty=q_data.get('difficulty', 1),
        year=q_data.get('year', ''),
        stem=q_data.get('stem', ''),
        options=options_str,
        answer=q_data.get('answer', ''),
        analysis=q_data.get('analysis', ''),
        knowledge_point=q_data.get('knowledge_point', '')
    )
    db.session.add(q)
