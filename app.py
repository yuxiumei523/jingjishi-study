"""初级经济师（人力资源方向）学习软件 - Flask主应用
支持本地和云端部署
"""
import os
import json
import sqlite3
import random
from datetime import datetime, timedelta
from flask import Flask, render_template, request, jsonify

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, 'data')
DB_PATH = os.path.join(BASE_DIR, 'study.db')

# 模拟考试配置
EXAM_DURATION = 90 * 60  # 90分钟
EXAM_SINGLE_COUNT = 50
EXAM_MULTI_COUNT = 20


def get_db():
    """获取数据库连接"""
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    return db


def init_app():
    """应用启动时初始化数据库"""
    if not os.path.exists(DB_PATH):
        import init_db
        init_db.init_database()
        init_db.import_questions()
        print("数据库初始化完成")


# ==================== 页面路由 ====================

@app.route('/')
def index():
    return render_template('index.html')


# ==================== 统计API ====================

@app.route('/api/stats')
def get_stats():
    db = get_db()
    c = db.cursor()

    total_q = c.execute("SELECT COUNT(*) FROM questions").fetchone()[0]
    studied = c.execute("SELECT COUNT(DISTINCT question_id) FROM study_records").fetchone()[0]
    correct = c.execute("SELECT COUNT(*) FROM study_records WHERE is_correct=1").fetchone()[0]
    wrong = c.execute("SELECT COUNT(*) FROM wrong_questions WHERE mastered=0").fetchone()[0]
    fav = c.execute("SELECT COUNT(*) FROM favorites").fetchone()[0]
    exams = c.execute("SELECT * FROM exam_records ORDER BY created_at DESC LIMIT 5").fetchall()

    # 最近7天
    now = datetime.now()
    daily_stats = []
    for i in range(6, -1, -1):
        day = (now - timedelta(days=i)).date()
        day_start = day.strftime('%Y-%m-%d 00:00:00')
        day_end = day.strftime('%Y-%m-%d 23:59:59')
        count = c.execute("SELECT COUNT(*) FROM study_records WHERE created_at BETWEEN ? AND ?", (day_start, day_end)).fetchone()[0]
        correct_count = c.execute("SELECT COUNT(*) FROM study_records WHERE created_at BETWEEN ? AND ? AND is_correct=1", (day_start, day_end)).fetchone()[0]
        daily_stats.append({'date': day.strftime('%m-%d'), 'total': count, 'correct': correct_count})

    # 各科目
    subjects = []
    for subj_name in ['经济基础', '人力资源']:
        subj_total = c.execute("SELECT COUNT(*) FROM questions WHERE subject=?", (subj_name,)).fetchone()[0]
        subj_studied = c.execute(
            "SELECT COUNT(DISTINCT sr.question_id) FROM study_records sr JOIN questions q ON sr.question_id=q.id WHERE q.subject=?",
            (subj_name,)).fetchone()[0]
        subj_correct = c.execute(
            "SELECT COUNT(*) FROM study_records sr JOIN questions q ON sr.question_id=q.id WHERE q.subject=? AND sr.is_correct=1",
            (subj_name,)).fetchone()[0]
        subjects.append({
            'name': subj_name, 'total': subj_total, 'studied': subj_studied,
            'correct': subj_correct,
            'rate': round(subj_correct / subj_studied * 100, 1) if subj_studied > 0 else 0
        })

    # 章节掌握度
    chapters = []
    ch_rows = c.execute("SELECT DISTINCT chapter, subject FROM questions").fetchall()
    for row in ch_rows:
        ch_name, ch_subject = row['chapter'], row['subject']
        ch_total = c.execute("SELECT COUNT(*) FROM questions WHERE chapter=? AND subject=?", (ch_name, ch_subject)).fetchone()[0]
        ch_studied = c.execute(
            "SELECT COUNT(DISTINCT sr.question_id) FROM study_records sr JOIN questions q ON sr.question_id=q.id WHERE q.chapter=? AND q.subject=?",
            (ch_name, ch_subject)).fetchone()[0]
        ch_correct = c.execute(
            "SELECT COUNT(*) FROM study_records sr JOIN questions q ON sr.question_id=q.id WHERE q.chapter=? AND q.subject=? AND sr.is_correct=1",
            (ch_name, ch_subject)).fetchone()[0]
        if ch_studied > 0:
            chapters.append({
                'name': ch_name, 'subject': ch_subject, 'total': ch_total,
                'studied': ch_studied,
                'rate': round(ch_correct / ch_studied * 100, 1)
            })
    chapters.sort(key=lambda x: x['rate'])

    db.close()

    return jsonify({
        'total_questions': total_q,
        'studied_questions': studied,
        'correct_count': correct,
        'accuracy': round(correct / studied * 100, 1) if studied > 0 else 0,
        'wrong_count': wrong,
        'favorite_count': fav,
        'exam_count': len(exams),
        'recent_exams': [{'id': e['id'], 'score': e['score'], 'total': e['total'],
                          'detail': json.loads(e['detail']) if e['detail'] else {},
                          'created_at': e['created_at']} for e in exams],
        'daily_stats': daily_stats,
        'subjects': subjects,
        'chapters': chapters[:10]
    })


# ==================== 题库API ====================

@app.route('/api/chapters')
def get_chapters():
    subject = request.args.get('subject', '')
    db = get_db()
    c = db.cursor()

    if subject:
        rows = c.execute("SELECT DISTINCT chapter, subject FROM questions WHERE subject=?", (subject,)).fetchall()
    else:
        rows = c.execute("SELECT DISTINCT chapter, subject FROM questions").fetchall()

    result = {}
    for row in rows:
        ch_name, ch_subject = row['chapter'], row['subject']
        if ch_subject not in result:
            result[ch_subject] = {}
        if ch_name not in result[ch_subject]:
            count = c.execute("SELECT COUNT(*) FROM questions WHERE subject=? AND chapter=?", (ch_subject, ch_name)).fetchone()[0]
            result[ch_subject][ch_name] = count

    db.close()
    return jsonify(result)


@app.route('/api/questions')
def get_questions():
    page = int(request.args.get('page', 1))
    per_page = int(request.args.get('per_page', 10))
    subject = request.args.get('subject', '')
    chapter = request.args.get('chapter', '')
    q_type = request.args.get('type', '')
    mode = request.args.get('mode', '')

    db = get_db()
    c = db.cursor()

    where = []
    params = []
    if subject:
        where.append("subject=?")
        params.append(subject)
    if chapter:
        where.append("chapter=?")
        params.append(chapter)
    if q_type:
        where.append("type=?")
        params.append(q_type)

    where_clause = (" WHERE " + " AND ".join(where)) if where else ""

    if mode == 'random':
        total = c.execute(f"SELECT COUNT(*) FROM questions{where_clause}", params).fetchone()[0]
        rows = c.execute(f"SELECT * FROM questions{where_clause} ORDER BY RANDOM() LIMIT ?", params + [per_page]).fetchall()
        offset = 0
    else:
        total = c.execute(f"SELECT COUNT(*) FROM questions{where_clause}", params).fetchone()[0]
        offset = (page - 1) * per_page
        rows = c.execute(f"SELECT * FROM questions{where_clause} ORDER BY id LIMIT ? OFFSET ?", params + [per_page, offset]).fetchall()

    questions = []
    for row in rows:
        questions.append({
            'id': row['id'], 'subject': row['subject'], 'chapter': row['chapter'],
            'section': row['section'] or '', 'type': row['type'],
            'difficulty': row['difficulty'], 'year': row['year'] or '',
            'stem': row['stem'], 'options': json.loads(row['options']),
            'answer': row['answer'], 'analysis': row['analysis'] or '',
            'knowledge_point': row['knowledge_point'] or ''
        })

    db.close()
    return jsonify({
        'questions': questions, 'total': total,
        'page': page, 'per_page': per_page,
        'total_pages': (total + per_page - 1) // per_page
    })


@app.route('/api/answer', methods=['POST'])
def submit_answer():
    data = request.json
    qid = data.get('question_id')
    user_answer = data.get('answer', '')

    db = get_db()
    c = db.cursor()
    row = c.execute("SELECT * FROM questions WHERE id=?", (qid,)).fetchone()
    if not row:
        db.close()
        return jsonify({'error': '题目不存在'}), 404

    is_correct = user_answer.strip().upper() == row['answer'].strip().upper()

    c.execute("INSERT INTO study_records (question_id, is_correct, user_answer) VALUES (?, ?, ?)",
              (qid, is_correct, user_answer))

    if not is_correct:
        existing = c.execute("SELECT * FROM wrong_questions WHERE question_id=?", (qid,)).fetchone()
        if existing:
            c.execute("UPDATE wrong_questions SET wrong_count=wrong_count+1, last_wrong_at=?, mastered=0 WHERE question_id=?",
                      (datetime.now(), qid))
        else:
            c.execute("INSERT INTO wrong_questions (question_id) VALUES (?)", (qid,))
    else:
        c.execute("UPDATE wrong_questions SET mastered=1 WHERE question_id=? AND mastered=0", (qid,))

    db.commit()
    db.close()

    return jsonify({
        'correct': is_correct,
        'correct_answer': row['answer'],
        'analysis': row['analysis'] or '',
        'knowledge_point': row['knowledge_point'] or ''
    })


# ==================== 收藏API ====================

@app.route('/api/favorite', methods=['POST'])
def toggle_favorite():
    data = request.json
    qid = data.get('question_id')
    db = get_db()
    c = db.cursor()
    existing = c.execute("SELECT * FROM favorites WHERE question_id=?", (qid,)).fetchone()
    if existing:
        c.execute("DELETE FROM favorites WHERE question_id=?", (qid,))
        db.commit()
        db.close()
        return jsonify({'favorited': False})
    else:
        c.execute("INSERT INTO favorites (question_id) VALUES (?)", (qid,))
        db.commit()
        db.close()
        return jsonify({'favorited': True})


# ==================== 错题本API ====================

@app.route('/api/wrong-questions')
def get_wrong_questions():
    page = int(request.args.get('page', 1))
    per_page = int(request.args.get('per_page', 10))
    subject = request.args.get('subject', '')

    db = get_db()
    c = db.cursor()

    if subject:
        rows = c.execute("""
            SELECT q.* FROM wrong_questions wq
            JOIN questions q ON wq.question_id=q.id
            WHERE wq.mastered=0 AND q.subject=?
            ORDER BY wq.last_wrong_at DESC
        """, (subject,)).fetchall()
    else:
        rows = c.execute("""
            SELECT q.* FROM wrong_questions wq
            JOIN questions q ON wq.question_id=q.id
            WHERE wq.mastered=0
            ORDER BY wq.last_wrong_at DESC
        """).fetchall()

    total = len(rows)
    start = (page - 1) * per_page
    end = start + per_page
    page_rows = rows[start:end]

    questions = [dict(row) for row in page_rows]
    for q in questions:
        q['options'] = json.loads(q['options'])

    db.close()
    return jsonify({
        'questions': questions, 'total': total,
        'page': page, 'total_pages': (total + per_page - 1) // per_page
    })


@app.route('/api/wrong-questions/<qid>', methods=['DELETE'])
def delete_wrong_question(qid):
    db = get_db()
    c = db.cursor()
    c.execute("UPDATE wrong_questions SET mastered=1 WHERE question_id=?", (qid,))
    db.commit()
    db.close()
    return jsonify({'success': True})


# ==================== 模拟考试API ====================

@app.route('/api/exam/start')
def start_exam():
    subject = request.args.get('subject', '')
    use_real = request.args.get('use_real', 'false') == 'true'
    year = request.args.get('year', '')

    if use_real:
        exam_file = os.path.join(DATA_DIR, 'exam_papers.json')
        with open(exam_file, 'r', encoding='utf-8') as f:
            papers = json.load(f)
        if subject:
            papers = [p for p in papers if p['subject'] == subject]
        if year:
            papers = [p for p in papers if p['year'] == year]
        if papers:
            paper = random.choice(papers)
            return jsonify({
                'exam_id': f"exam_{datetime.now().strftime('%Y%m%d%H%M%S')}",
                'duration': EXAM_DURATION,
                'year': paper['year'], 'subject': paper['subject'],
                'questions': paper['questions'], 'total': len(paper['questions'])
            })
        return jsonify({'error': '没有匹配的真题'}), 404

    # 随机组卷
    db = get_db()
    c = db.cursor()

    if subject:
        singles = c.execute("SELECT * FROM questions WHERE type='single' AND subject=?", (subject,)).fetchall()
        multis = c.execute("SELECT * FROM questions WHERE type='multi' AND subject=?", (subject,)).fetchall()
    else:
        singles = c.execute("SELECT * FROM questions WHERE type='single'").fetchall()
        multis = c.execute("SELECT * FROM questions WHERE type='multi'").fetchall()

    db.close()

    singles = list(singles)
    multis = list(multis)
    random.shuffle(singles)
    random.shuffle(multis)

    single_n = min(EXAM_SINGLE_COUNT, len(singles))
    multi_n = min(EXAM_MULTI_COUNT, len(multis))

    selected = singles[:single_n] + multis[:multi_n]
    random.shuffle(selected)

    questions = []
    for row in selected:
        q = dict(row)
        q['options'] = json.loads(q['options'])
        questions.append(q)

    if not questions:
        return jsonify({'error': '题库中没有可用题目'}), 400

    return jsonify({
        'exam_id': f"exam_{datetime.now().strftime('%Y%m%d%H%M%S')}",
        'duration': EXAM_DURATION,
        'year': '随机组卷',
        'subject': subject or '综合',
        'questions': questions,
        'total': len(questions)
    })


@app.route('/api/exam/submit', methods=['POST'])
def submit_exam():
    data = request.json
    answers = data.get('answers', {})
    questions = data.get('questions', [])

    db = get_db()
    c = db.cursor()

    correct_count = 0
    detail = []
    for q in questions:
        qid = q['id']
        user_ans = answers.get(qid, '')
        is_correct = user_ans.strip().upper() == q['answer'].strip().upper()
        if is_correct:
            correct_count += 1

        detail.append({
            'question_id': qid, 'stem': q['stem'], 'options': q['options'],
            'correct_answer': q['answer'], 'user_answer': user_ans,
            'is_correct': is_correct, 'analysis': q.get('analysis', '')
        })

        c.execute("INSERT INTO study_records (question_id, is_correct, user_answer) VALUES (?, ?, ?)",
                  (qid, is_correct, user_ans))
        if not is_correct:
            existing = c.execute("SELECT * FROM wrong_questions WHERE question_id=?", (qid,)).fetchone()
            if existing:
                c.execute("UPDATE wrong_questions SET wrong_count=wrong_count+1, mastered=0 WHERE question_id=?", (qid,))
            else:
                c.execute("INSERT INTO wrong_questions (question_id) VALUES (?)", (qid,))

    total = len(questions)
    score = round(correct_count / total * 100) if total > 0 else 0

    c.execute("INSERT INTO exam_records (score, total, detail) VALUES (?, ?, ?)",
              (score, total, json.dumps(detail, ensure_ascii=False)))
    db.commit()
    db.close()

    return jsonify({'score': score, 'correct': correct_count, 'total': total, 'detail': detail})


@app.route('/api/exam/records')
def get_exam_records():
    db = get_db()
    c = db.cursor()
    rows = c.execute("SELECT * FROM exam_records ORDER BY created_at DESC").fetchall()
    result = [{'id': r['id'], 'score': r['score'], 'total': r['total'],
               'detail': json.loads(r['detail']) if r['detail'] else {},
               'created_at': r['created_at']} for r in rows]
    db.close()
    return jsonify(result)


# ==================== 教材API ====================

@app.route('/api/textbook')
def get_textbook():
    with open(os.path.join(DATA_DIR, 'textbook.json'), 'r', encoding='utf-8') as f:
        return jsonify(json.load(f))


# ==================== 三色笔记API ====================

@app.route('/api/notes')
def get_notes():
    with open(os.path.join(DATA_DIR, 'notes.json'), 'r', encoding='utf-8') as f:
        return jsonify(json.load(f))


# ==================== 真题API ====================

@app.route('/api/exam-papers')
def get_exam_papers():
    with open(os.path.join(DATA_DIR, 'exam_papers.json'), 'r', encoding='utf-8') as f:
        papers = json.load(f)
    summary = [{'year': p['year'], 'subject': p['subject'], 'question_count': len(p['questions'])} for p in papers]
    return jsonify(summary)


# ==================== 启动 ====================

init_app()

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=int(os.environ.get('PORT', 5000)), debug=False)
