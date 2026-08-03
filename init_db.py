"""初始化数据库并导入题库数据"""
import os
import json
import sqlite3

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'study.db')


def init_database():
    """创建数据库表结构"""
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()

    c.execute('''CREATE TABLE IF NOT EXISTS questions (
        id TEXT PRIMARY KEY,
        subject TEXT NOT NULL,
        chapter TEXT NOT NULL,
        section TEXT,
        type TEXT NOT NULL,
        difficulty INTEGER DEFAULT 1,
        year TEXT DEFAULT '',
        stem TEXT NOT NULL,
        options TEXT NOT NULL,
        answer TEXT NOT NULL,
        analysis TEXT DEFAULT '',
        knowledge_point TEXT DEFAULT ''
    )''')

    c.execute('''CREATE TABLE IF NOT EXISTS study_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_id TEXT NOT NULL,
        is_correct BOOLEAN DEFAULT 0,
        user_answer TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')

    c.execute('''CREATE TABLE IF NOT EXISTS wrong_questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_id TEXT NOT NULL,
        wrong_count INTEGER DEFAULT 1,
        last_wrong_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        mastered BOOLEAN DEFAULT 0
    )''')

    c.execute('''CREATE TABLE IF NOT EXISTS favorites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_id TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')

    c.execute('''CREATE TABLE IF NOT EXISTS exam_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        score INTEGER NOT NULL,
        total INTEGER NOT NULL,
        detail TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')

    conn.commit()
    conn.close()
    print("数据库表结构创建完成")


def import_questions():
    """从JSON文件导入题目"""
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()

    # 检查是否已有数据
    c.execute("SELECT COUNT(*) FROM questions")
    if c.fetchone()[0] > 0:
        print("题库数据已存在，跳过导入")
        conn.close()
        return

    imported = 0

    # 导入经济基础题库
    eb_file = os.path.join(DATA_DIR, 'economics_basic.json')
    if os.path.exists(eb_file):
        with open(eb_file, 'r', encoding='utf-8') as f:
            questions = json.load(f)
        for q in questions:
            try:
                c.execute(
                    "INSERT OR IGNORE INTO questions (id, subject, chapter, section, type, difficulty, year, stem, options, answer, analysis, knowledge_point) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                    (q['id'], q.get('subject', '经济基础'), q.get('chapter', ''),
                     q.get('section', ''), q.get('type', 'single'), q.get('difficulty', 1),
                     q.get('year', ''), q['stem'], json.dumps(q.get('options', {}), ensure_ascii=False),
                     q['answer'], q.get('analysis', ''), q.get('knowledge_point', ''))
                )
                imported += 1
            except Exception as e:
                print(f"  跳过 {q.get('id')}: {e}")

    # 导入人力资源题库
    hr_file = os.path.join(DATA_DIR, 'hr_professional.json')
    if os.path.exists(hr_file):
        with open(hr_file, 'r', encoding='utf-8') as f:
            questions = json.load(f)
        for q in questions:
            try:
                c.execute(
                    "INSERT OR IGNORE INTO questions (id, subject, chapter, section, type, difficulty, year, stem, options, answer, analysis, knowledge_point) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                    (q['id'], q.get('subject', '人力资源'), q.get('chapter', ''),
                     q.get('section', ''), q.get('type', 'single'), q.get('difficulty', 1),
                     q.get('year', ''), q['stem'], json.dumps(q.get('options', {}), ensure_ascii=False),
                     q['answer'], q.get('analysis', ''), q.get('knowledge_point', ''))
                )
                imported += 1
            except Exception as e:
                print(f"  跳过 {q.get('id')}: {e}")

    # 导入真题
    exam_file = os.path.join(DATA_DIR, 'exam_papers.json')
    if os.path.exists(exam_file):
        with open(exam_file, 'r', encoding='utf-8') as f:
            papers = json.load(f)
        for paper in papers:
            for q in paper.get('questions', []):
                qid = q.get('id', f"{paper['year']}-{paper['subject']}-{q.get('stem', '')[:8]}")
                try:
                    c.execute(
                        "INSERT OR IGNORE INTO questions (id, subject, chapter, section, type, difficulty, year, stem, options, answer, analysis, knowledge_point) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                        (qid, paper['subject'], f"{paper['year']}真题", '',
                         q.get('type', 'single'), 2, paper['year'],
                         q['stem'], json.dumps(q.get('options', {}), ensure_ascii=False),
                         q['answer'], q.get('analysis', ''), q.get('knowledge_point', ''))
                    )
                    imported += 1
                except Exception as e:
                    print(f"  跳过 {qid}: {e}")

    conn.commit()
    conn.close()
    print(f"成功导入 {imported} 道题目")


if __name__ == '__main__':
    # 删除旧数据库
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)
        print("已删除旧数据库")

    init_database()
    import_questions()

    # 验证
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT COUNT(*) FROM questions")
    total = c.fetchone()[0]
    c.execute("SELECT subject, COUNT(*) FROM questions GROUP BY subject")
    for subj, count in c.fetchall():
        print(f"  {subj}: {count}题")
    print(f"总计: {total}题")
    conn.close()
