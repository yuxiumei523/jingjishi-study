// ============================================================
// 初级经济师学习助手 - 前端应用
// ============================================================

const App = {
  currentPage: 'home',

  // ---- 工具函数 ----

  /** HTML 转义 */
  escapeHtml(s) {
    if (!s) return '';
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  /** 轻量 Toast */
  showToast(msg, type) {
    type = type || 'info';
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast toast-' + type;
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(function () {
      toast.classList.add('toast-hide');
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    }, 2500);
  },

  /** 模态框 */
  showModal(title, content, footerHtml) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = content;
    document.getElementById('modal-footer').innerHTML = footerHtml || '';
    document.getElementById('modal-overlay').style.display = 'flex';
  },

  closeModal(e) {
    if (e && e.target !== document.getElementById('modal-overlay')) return;
    document.getElementById('modal-overlay').style.display = 'none';
  },

  /** 格式化难度 */
  formatDifficulty(n) {
    n = parseInt(n) || 1;
    var stars = '';
    for (var i = 0; i < n; i++) stars += '\u2605';
    for (var i = n; i < 5; i++) stars += '\u2606';
    return stars;
  },

  /** 格式化日期 */
  formatDate(d) {
    if (!d) return '--';
    var dt = new Date(d);
    var y = dt.getFullYear();
    var m = String(dt.getMonth() + 1).padStart(2, '0');
    var day = String(dt.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  },

  // ---- API 封装 ----

  async api(path, options) {
    options = options || {};
    var headers = options.headers || {};
    if (!headers['Content-Type'] && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }
    try {
      var res = await fetch(path, {
        headers: headers,
        ...options
      });
      if (!res.ok) {
        var errText = '';
        try { errText = await res.text(); } catch (e) {}
        throw new Error('HTTP ' + res.status + ': ' + errText);
      }
      return res.json();
    } catch (e) {
      console.error('API Error:', e);
      App.showToast('请求失败: ' + e.message, 'error');
      throw e;
    }
  },

  // ---- SPA 路由 ----

  navigate(page) {
    this.currentPage = page;
    // 更新侧边栏激活状态
    var items = document.querySelectorAll('.nav-item');
    for (var i = 0; i < items.length; i++) {
      items[i].classList.remove('active');
      if (items[i].getAttribute('data-page') === page) {
        items[i].classList.add('active');
      }
    }
    // 隐藏所有页面
    var pages = document.querySelectorAll('.page');
    for (var j = 0; j < pages.length; j++) {
      pages[j].style.display = 'none';
    }
    // 显示目标页面
    var target = document.getElementById('page-' + page);
    if (target) target.style.display = '';

    // 加载页面数据
    switch (page) {
      case 'home': this.loadHome(); break;
      case 'textbook': this.loadTextbook(); break;
      case 'notes': this.loadNotes(); break;
      case 'practice': this.loadPractice(); break;
      case 'exam': this.showExamSetup(); break;
      case 'wrong': this.loadWrong(); break;
      case 'stats': this.loadStats(); break;
    }
  },

  // ---- 初始化 ----

  init() {
    // 设置日期
    var now = new Date();
    document.getElementById('topbar-date').textContent =
      now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日 ' +
      ['日', '一', '二', '三', '四', '五', '六'][now.getDay()];

    // 默认显示首页
    this.navigate('home');
  },

  // ==========================================================
  // 首页
  // ==========================================================

  homeChart: null,

  async loadHome() {
    try {
      var stats = await this.api('/api/stats');
      this.renderHomeStats(stats);
      this.renderHomeExamRecords(stats);
      this.renderHomeChart(stats);
    } catch (e) {
      // 静默处理
    }
  },

  renderHomeStats(stats) {
    var container = document.getElementById('home-stats-cards');
    var cards = [
      { label: '总题数', value: stats.total_questions || 0, color: '#4A90D9', icon: '\uD83D\uDCDA' },
      { label: '已做题数', value: stats.studied_questions || 0, color: '#50C878', icon: '\u2705' },
      { label: '正确率', value: (stats.accuracy || 0) + '%', color: '#F5A623', icon: '\uD83C\uDFAF' },
      { label: '错题数', value: stats.wrong_count || 0, color: '#E74C3C', icon: '\u274C' }
    ];
    var html = '';
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      html += '<div class="stat-card" style="border-top: 3px solid ' + c.color + '">';
      html += '<div class="stat-icon">' + c.icon + '</div>';
      html += '<div class="stat-value">' + c.value + '</div>';
      html += '<div class="stat-label">' + c.label + '</div>';
      html += '</div>';
    }
    container.innerHTML = html;
  },

  renderHomeExamRecords(stats) {
    var container = document.getElementById('home-exam-records');
    var records = stats.recent_exams || [];
    if (!records.length) {
      container.innerHTML = '<div class="empty-state">暂无考试记录</div>';
      return;
    }
    var html = '<table class="data-table"><thead><tr><th>时间</th><th>科目</th><th>分数</th><th>正确率</th></tr></thead><tbody>';
    for (var i = 0; i < records.length; i++) {
      var r = records[i];
      html += '<tr>';
      html += '<td>' + this.formatDate(r.created_at) + '</td>';
      html += '<td>' + this.escapeHtml(r.subject_name || r.subject || '--') + '</td>';
      html += '<td>' + (r.score || 0) + ' / ' + (r.total || 0) + '</td>';
      html += '<td>' + (r.accuracy != null ? r.accuracy + '%' : '--') + '</td>';
      html += '</tr>';
    }
    html += '</tbody></table>';
    container.innerHTML = html;
  },

  renderHomeChart(stats) {
    if (this.homeChart) this.homeChart.destroy();
    var ctx = document.getElementById('home-daily-chart');
    if (!ctx) return;
    var daily = stats.daily_stats || [];
    var labels = [];
    var data = [];
    for (var i = 0; i < daily.length; i++) {
      labels.push(daily[i].date || '');
      data.push(daily[i].total || 0);
    }
    // 兜底数据
    if (!labels.length) {
      var today = new Date();
      for (var d = 6; d >= 0; d--) {
        var dt = new Date(today);
        dt.setDate(dt.getDate() - d);
        labels.push((dt.getMonth() + 1) + '/' + dt.getDate());
        data.push(0);
      }
    }
    this.homeChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: '答题数量',
          data: data,
          borderColor: '#4A90D9',
          backgroundColor: 'rgba(74,144,217,0.1)',
          fill: true,
          tension: 0.3,
          pointRadius: 4,
          pointBackgroundColor: '#4A90D9'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: { beginAtZero: true, ticks: { stepSize: 1 } }
        }
      }
    });
  },

  // ==========================================================
  // 教材全解
  // ==========================================================

  async loadTextbook() {
    var treeContainer = document.getElementById('textbook-tree');
    treeContainer.innerHTML = '<div class="loading">加载中...</div>';
    try {
      var data = await this.api('/api/textbook');
      this.renderTextbookTree(data);
    } catch (e) {
      treeContainer.innerHTML = '<div class="empty-state">加载教材失败</div>';
    }
  },

  renderTextbookTree(data) {
    var container = document.getElementById('textbook-tree');
    // 教材数据结构: data.subjects[].modules[].chapters[]
    var subjects = data.subjects || [];
    if (!subjects.length) {
      container.innerHTML = '<div class="empty-state">暂无教材数据</div>';
      return;
    }

    var html = '';
    var chapterIdx = 0;
    for (var s = 0; s < subjects.length; s++) {
      var subj = subjects[s];
      var modules = subj.modules || [];
      for (var i = 0; i < modules.length; i++) {
        var mod = modules[i];
        chapterIdx++;
        var modKey = 'mod_' + s + '_' + i;
        html += '<div class="tree-module">';
        html += '<div class="tree-module-title" onclick="App.toggleTreeModule(this)">';
        html += '<span class="tree-arrow">▶</span> ';
        html += '<strong>' + this.escapeHtml(subj.name) + '</strong> · ';
        html += this.escapeHtml(mod.name);
        html += '</div>';
        html += '<div class="tree-chapters" style="display:block;">';
        var chapters = mod.chapters || [];
        for (var j = 0; j < chapters.length; j++) {
          var ch = chapters[j];
          var chKey = modKey + '_' + j;
          html += '<div class="tree-chapter" data-chapter-key="' + chKey + '" onclick="App.loadChapterContent(this)">';
          html += '<span class="tree-chapter-dot"></span> ';
          html += this.escapeHtml(ch.title);
          html += '</div>';
        }
        html += '</div></div>';
      }
    }
    container.innerHTML = html;

    // 把章节数据缓存到 this 对象上方便查找
    this._textbookData = data;
  },

  toggleTreeModule(el) {
    var chapters = el.nextElementSibling;
    if (chapters) {
      var arrow = el.querySelector('.tree-arrow');
      if (chapters.style.display === 'none') {
        chapters.style.display = 'block';
        if (arrow) arrow.textContent = '▼';
      } else {
        chapters.style.display = 'none';
        if (arrow) arrow.textContent = '▶';
      }
    }
  },

  async loadChapterContent(el) {
    var chapterKey = el.getAttribute('data-chapter-key');
    // 高亮选中
    var all = document.querySelectorAll('.tree-chapter');
    for (var i = 0; i < all.length; i++) all[i].classList.remove('active');
    el.classList.add('active');

    var detail = document.getElementById('textbook-detail');
    detail.innerHTML = '<div class="loading">加载中...</div>';

    try {
      // 从缓存拿数据
      var data = this._textbookData;
      if (!data) {
        data = await this.api('/api/textbook');
        this._textbookData = data;
      }

      // 解析 chapterKey: "mod_<subjIdx>_<modIdx>_<chIdx>"
      var parts = chapterKey.split('_');
      var sIdx = parseInt(parts[1]);
      var mIdx = parseInt(parts[2]);
      var cIdx = parseInt(parts[3]);

      var chapter = null;
      var subjects = data.subjects || [];
      if (subjects[sIdx] && subjects[sIdx].modules[mIdx] && subjects[sIdx].modules[mIdx].chapters[cIdx]) {
        chapter = subjects[sIdx].modules[mIdx].chapters[cIdx];
      }

      // 兜底
      if (!chapter) {
        chapter = {
          title: el.textContent.trim(),
          key_points: [],
          content: '暂无详细内容，请查看教材原文。',
          examples: []
        };
      }
      this.renderChapterDetail(chapter);
    } catch (e) {
      detail.innerHTML = '<div class="empty-state">加载章节内容失败</div>';
    }
  },

  renderChapterDetail(chapter) {
    var detail = document.getElementById('textbook-detail');
    var html = '<div class="chapter-detail">';
    html += '<h2 class="chapter-title">' + this.escapeHtml(chapter.title || chapter.name || '章节') + '</h2>';
    // 核心考点
    var keyPoints = chapter.key_points || [];
    if (keyPoints.length) {
      html += '<div class="key-points"><h4>核心考点</h4><ul>';
      for (var i = 0; i < keyPoints.length; i++) {
        html += '<li>' + this.escapeHtml(keyPoints[i]) + '</li>';
      }
      html += '</ul></div>';
    }
    // 知识精讲
    html += '<div class="knowledge-content"><h4>知识精讲</h4>';
    html += '<div class="content-body">' + (chapter.content || '暂无内容') + '</div>';
    html += '</div>';
    // 典型例题
    var examples = chapter.examples || [];
    if (examples.length) {
      html += '<div class="chapter-examples"><h4>典型例题</h4>';
      for (var j = 0; j < examples.length; j++) {
        var ex = examples[j];
        html += '<div class="example-item">';
        if (typeof ex === 'string') {
          html += '<div class="example-question">' + (j + 1) + '. ' + this.escapeHtml(ex) + '</div>';
        } else {
          html += '<div class="example-question">' + (j + 1) + '. ' + this.escapeHtml(ex.question || ex.title || '') + '</div>';
          if (ex.options && ex.options.length) {
            html += '<div class="example-options">';
            var labels = ['A', 'B', 'C', 'D', 'E'];
            for (var k = 0; k < ex.options.length; k++) {
              html += '<div class="example-option">' + labels[k] + '. ' + this.escapeHtml(ex.options[k]) + '</div>';
            }
            html += '</div>';
          }
          if (ex.answer) {
            html += '<div class="example-answer">答案：' + this.escapeHtml(ex.answer) + '</div>';
          }
          if (ex.analysis) {
            html += '<div class="example-analysis">解析：' + this.escapeHtml(ex.analysis) + '</div>';
          }
        }
        html += '</div>';
      }
      html += '</div>';
    }
    html += '</div>';
    detail.innerHTML = html;
  },

  // ==========================================================
  // 三色笔记
  // ==========================================================

  _notesData: null,

  async loadNotes() {
    var tree = document.getElementById('notes-tree');
    tree.innerHTML = '<div class="loading">加载中...</div>';
    try {
      var data = await this.api('/api/notes');
      this._notesData = data;
      this.renderNotesTree(data);
    } catch (e) {
      tree.innerHTML = '<div class="empty-state">加载笔记失败</div>';
    }
  },

  renderNotesTree(data) {
    var container = document.getElementById('notes-tree');
    var subjects = data.subjects || [];
    if (!subjects.length) {
      container.innerHTML = '<div class="empty-state">暂无笔记数据</div>';
      return;
    }

    var html = '';
    for (var s = 0; s < subjects.length; s++) {
      var subj = subjects[s];
      var modules = subj.modules || [];
      for (var i = 0; i < modules.length; i++) {
        var mod = modules[i];
        var modKey = 'nmod_' + s + '_' + i;
        html += '<div class="tree-module">';
        html += '<div class="tree-module-title" onclick="App.toggleTreeModule(this)">';
        html += '<span class="tree-arrow">▶</span> ';
        html += '<strong>' + this.escapeHtml(subj.name) + '</strong> · ';
        html += this.escapeHtml(mod.name);
        html += '</div>';
        html += '<div class="tree-chapters" style="display:block;">';
        var chapters = mod.chapters || [];
        for (var j = 0; j < chapters.length; j++) {
          var ch = chapters[j];
          var chKey = modKey + '_' + j;
          html += '<div class="tree-chapter" data-notes-key="' + chKey + '" onclick="App.loadNotesChapter(this)">';
          html += '<span class="tree-chapter-dot"></span> ';
          html += this.escapeHtml(ch.title);
          html += '</div>';
        }
        html += '</div></div>';
      }
    }
    container.innerHTML = html;
  },

  async loadNotesChapter(el) {
    var chapterKey = el.getAttribute('data-notes-key');
    // 高亮选中
    var all = document.querySelectorAll('.tree-chapter');
    for (var i = 0; i < all.length; i++) all[i].classList.remove('active');
    el.classList.add('active');

    var detail = document.getElementById('notes-detail');
    detail.innerHTML = '<div class="loading">加载中...</div>';

    try {
      var data = this._notesData;
      if (!data) {
        data = await this.api('/api/notes');
        this._notesData = data;
      }

      // 解析 key: "nmod_<subjIdx>_<modIdx>_<chIdx>"
      var parts = chapterKey.split('_');
      var sIdx = parseInt(parts[1]);
      var mIdx = parseInt(parts[2]);
      var cIdx = parseInt(parts[3]);

      var chapter = null;
      var subjects = data.subjects || [];
      if (subjects[sIdx] && subjects[sIdx].modules[mIdx] && subjects[sIdx].modules[mIdx].chapters[cIdx]) {
        chapter = subjects[sIdx].modules[mIdx].chapters[cIdx];
      }

      if (!chapter) {
        detail.innerHTML = '<div class="empty-state">未找到笔记内容</div>';
        return;
      }
      this.renderNotesDetail(chapter);
    } catch (e) {
      detail.innerHTML = '<div class="empty-state">加载笔记失败</div>';
    }
  },

  renderNotesDetail(chapter) {
    var detail = document.getElementById('notes-detail');
    var html = '<div class="notes-chapter-detail">';
    html += '<h2 class="chapter-title">' + this.escapeHtml(chapter.title) + '</h2>';

    // 红色 - 必背重点
    var reds = chapter.red_points || [];
    if (reds.length) {
      html += '<div class="note-section note-red">';
      html += '<div class="note-section-header"><span class="note-badge red">必背</span> 红色重点 · 直接背诵</div>';
      html += '<div class="note-list">';
      for (var i = 0; i < reds.length; i++) {
        html += '<div class="note-item note-item-red">' + this.escapeHtml(reds[i]) + '</div>';
      }
      html += '</div></div>';
    }

    // 蓝色 - 理解要点
    var blues = chapter.blue_points || [];
    if (blues.length) {
      html += '<div class="note-section note-blue">';
      html += '<div class="note-section-header"><span class="note-badge blue">理解</span> 蓝色要点 · 理解记忆</div>';
      html += '<div class="note-list">';
      for (var i = 0; i < blues.length; i++) {
        html += '<div class="note-item note-item-blue">' + this.escapeHtml(blues[i]) + '</div>';
      }
      html += '</div></div>';
    }

    // 绿色 - 补充提示
    var greens = chapter.green_points || [];
    if (greens.length) {
      html += '<div class="note-section note-green">';
      html += '<div class="note-section-header"><span class="note-badge green">提示</span> 绿色补充 · 口诀技巧</div>';
      html += '<div class="note-list">';
      for (var i = 0; i < greens.length; i++) {
        html += '<div class="note-item note-item-green">' + this.escapeHtml(greens[i]) + '</div>';
      }
      html += '</div></div>';
    }

    html += '</div>';
    detail.innerHTML = html;
  },

  // ==========================================================
  // 题库练习
  // ==========================================================

  practiceCurrentPage: 1,
  practiceTotalPages: 1,
  practiceQuestions: [],
  practiceCurrentIndex: 0,

  async loadPractice() {
    var chapterSelect = document.getElementById('filter-chapter');
    chapterSelect.innerHTML = '<option value="">全部章节</option>';
    try {
      var chapters = await this.api('/api/chapters');
      var list = chapters.chapters || chapters || [];
      for (var i = 0; i < list.length; i++) {
        chapterSelect.innerHTML += '<option value="' + list[i].id + '">' + this.escapeHtml(list[i].name) + '</option>';
      }
    } catch (e) {}
    // 重置状态
    this.practiceCurrentPage = 1;
    this.practiceQuestions = [];
    this.practiceCurrentIndex = 0;
    document.getElementById('practice-questions').innerHTML = '<div class="empty-state">请选择筛选条件后点击"刷题"</div>';
    document.getElementById('practice-pagination').innerHTML = '';
  },

  practiceFilterChanged() {
    var subject = document.getElementById('filter-subject').value;
    var chapterSelect = document.getElementById('filter-chapter');
    chapterSelect.innerHTML = '<option value="">全部章节</option>';
    if (subject) {
      this.api('/api/chapters?subject=' + encodeURIComponent(subject)).then(function(chapters) {
        var list = chapters.chapters || chapters || [];
        for (var i = 0; i < list.length; i++) {
          chapterSelect.innerHTML += '<option value="' + list[i].id + '">' + App.escapeHtml(list[i].name) + '</option>';
        }
      }).catch(function() {});
    }
  },

  async loadQuestions(page) {
    page = page || 1;
    this.practiceCurrentPage = page;
    var container = document.getElementById('practice-questions');
    container.innerHTML = '<div class="loading">加载题目中...</div>';
    try {
      var params = new URLSearchParams();
      params.set('page', page);
      params.set('per_page', '10');
      var subject = document.getElementById('filter-subject').value;
      var chapter = document.getElementById('filter-chapter').value;
      var type = document.getElementById('filter-type').value;
      var mode = document.getElementById('filter-mode').value;
      if (subject) params.set('subject', subject);
      if (chapter) params.set('chapter', chapter);
      if (type) params.set('type', type);
      if (mode) params.set('mode', mode);
      var data = await this.api('/api/questions?' + params.toString());
      this.practiceQuestions = data.questions || [];
      this.practiceTotalPages = data.total_pages || 1;
      this.practiceCurrentIndex = 0;
      if (this.practiceQuestions.length > 0) {
        this.renderQuestion(0);
      } else {
        container.innerHTML = '<div class="empty-state">暂无题目</div>';
      }
      this.renderPracticePagination();
    } catch (e) {
      container.innerHTML = '<div class="empty-state">加载题目失败</div>';
    }
  },

  renderQuestion(index) {
    this.practiceCurrentIndex = index;
    var q = this.practiceQuestions[index];
    if (!q) return;
    var container = document.getElementById('practice-questions');
    var typeLabels = { single: '单选题', multi: '多选题', multiple: '多选题', judge: '判断题' };
    var typeLabel = typeLabels[q.type] || '单选题';
    var difficultyStars = this.formatDifficulty(q.difficulty || 1);
    var isFav = q.is_favorite ? 'active' : '';
    var html = '<div class="question-card" data-question-id="' + q.id + '">';
    // 题头
    html += '<div class="question-header">';
    html += '<span class="question-number">第 ' + (index + 1) + ' 题</span>';
    html += '<span class="question-type">' + typeLabel + '</span>';
    html += '<span class="question-difficulty" title="难度">' + difficultyStars + '</span>';
    html += '<button class="fav-btn ' + isFav + '" onclick="App.toggleFavorite(\'' + q.id + '\', this)">' + (q.is_favorite ? '\u2605' : '\u2606') + '</button>';
    html += '</div>';
    // 题干
    html += '<div class="question-stem">' + this.escapeHtml(q.question || q.stem || '') + '</div>';
    // 选项（支持对象和数组两种格式）
    var options = q.options || [];
    var optionKeys = [];
    var optionTexts = [];
    if (Array.isArray(options)) {
      for (var k = 0; k < options.length; k++) {
        if (typeof options[k] === 'string') {
          optionKeys.push(String.fromCharCode(65 + k));
          optionTexts.push(options[k]);
        } else if (options[k] && options[k].key) {
          optionKeys.push(options[k].key);
          optionTexts.push(options[k].text || options[k].value || '');
        }
      }
    } else if (typeof options === 'object') {
      // 对象格式: {A: "...", B: "..."}
      var sortedKeys = Object.keys(options).sort();
      for (var k = 0; k < sortedKeys.length; k++) {
        optionKeys.push(sortedKeys[k]);
        optionTexts.push(options[sortedKeys[k]]);
      }
    }

    if (optionKeys.length) {
      html += '<div class="question-options">';
      var isMulti = (q.type === 'multi' || q.type === 'multiple');
      for (var i = 0; i < optionKeys.length; i++) {
        var optType = isMulti ? 'checkbox' : 'radio';
        var optClass = isMulti ? 'option-checkbox' : 'option-radio';
        html += '<label class="option-item ' + optClass + '">';
        html += '<input type="' + optType + '" name="question-answer" value="' + optionKeys[i] + '" onchange="App.onOptionSelect(this)">';
        html += '<span class="option-label">' + optionKeys[i] + '</span>';
        html += '<span class="option-text">' + this.escapeHtml(optionTexts[i] || '') + '</span>';
        html += '</label>';
      }
      html += '</div>';
    }
    // 答题反馈区域
    html += '<div class="answer-feedback" id="answer-feedback" style="display:none;"></div>';
    // 按钮
    html += '<div class="question-actions">';
    html += '<button class="btn btn-primary" onclick="App.submitAnswer(\'' + q.id + '\')">提交答案</button>';
    html += '<button class="btn btn-outline" onclick="App.prevQuestion()" ' + (index === 0 ? 'disabled' : '') + '>上一题</button>';
    html += '<button class="btn btn-outline" onclick="App.nextQuestion()" ' + (index >= this.practiceQuestions.length - 1 ? 'disabled' : '') + '>下一题</button>';
    html += '</div>';
    html += '</div>';
    container.innerHTML = html;
  },

  prevQuestion() {
    if (this.practiceCurrentIndex > 0) {
      this.renderQuestion(this.practiceCurrentIndex - 1);
    }
  },

  nextQuestion() {
    if (this.practiceCurrentIndex < this.practiceQuestions.length - 1) {
      this.renderQuestion(this.practiceCurrentIndex + 1);
    }
  },

  onOptionSelect(el) {
    // 清除之前的反馈
    var fb = document.getElementById('answer-feedback');
    if (fb) fb.style.display = 'none';
  },

  async submitAnswer(questionId) {
    var isMulti = false;
    var radio = document.querySelector('input[name="question-answer"]:checked');
    if (!radio) {
      // 检查多选
      var checkboxes = document.querySelectorAll('input[name="question-answer"]:checked');
      if (!checkboxes.length) {
        this.showToast('请先选择答案', 'warning');
        return;
      }
      isMulti = true;
    }
    var answer;
    if (isMulti) {
      var checkboxes = document.querySelectorAll('input[name="question-answer"]:checked');
      var vals = [];
      for (var i = 0; i < checkboxes.length; i++) vals.push(checkboxes[i].value);
      answer = vals.sort().join('');
    } else {
      answer = radio.value;
    }
    try {
      var result = await this.api('/api/answer', {
        method: 'POST',
        body: JSON.stringify({ question_id: questionId, answer: answer })
      });
      var fb = document.getElementById('answer-feedback');
      if (!fb) return;
      var isCorrect = result.correct || result.is_correct;
      fb.style.display = 'block';
      fb.className = 'answer-feedback ' + (isCorrect ? 'feedback-correct' : 'feedback-wrong');
      var html = '<div class="feedback-icon">' + (isCorrect ? '\u2705 回答正确！' : '\u274C 回答错误') + '</div>';
      html += '<div class="feedback-answer"><strong>正确答案：</strong>' + this.escapeHtml(result.correct_answer || '') + '</div>';
      if (result.knowledge_point) {
        html += '<div class="feedback-knowledge"><strong>关联考点：</strong>' + this.escapeHtml(result.knowledge_point) + '</div>';
      }
      if (result.analysis || result.explanation) {
        html += '<div class="feedback-explanation"><strong>解析：</strong>' + this.escapeHtml(result.analysis || result.explanation) + '</div>';
      }
      fb.innerHTML = html;

      // 高亮选项：正确变绿、用户错误的选择变红
      var correctAnswer = result.correct_answer || '';
      var inputs = document.querySelectorAll('input[name="question-answer"]');
      for (var j = 0; j < inputs.length; j++) {
        inputs[j].disabled = true;
        var label = inputs[j].closest('.option-item');
        if (label) {
          var val = inputs[j].value;
          if (correctAnswer.indexOf(val) !== -1) {
            label.classList.add('correct');
          } else if (inputs[j].checked) {
            label.classList.add('wrong');
          }
        }
      }
    } catch (e) {
      this.showToast('提交失败，请重试', 'error');
    }
  },

  async toggleFavorite(questionId, btn) {
    try {
      var result = await this.api('/api/favorite', {
        method: 'POST',
        body: JSON.stringify({ question_id: questionId })
      });
      if (result.is_favorite) {
        btn.classList.add('active');
        btn.innerHTML = '\u2605';
        this.showToast('已收藏', 'success');
      } else {
        btn.classList.remove('active');
        btn.innerHTML = '\u2606';
        this.showToast('已取消收藏', 'info');
      }
    } catch (e) {}
  },

  renderPracticePagination() {
    var container = document.getElementById('practice-pagination');
    if (this.practiceTotalPages <= 1) {
      container.innerHTML = '';
      return;
    }
    var html = '';
    html += '<button class="btn btn-sm" ' + (this.practiceCurrentPage <= 1 ? 'disabled' : '') + ' onclick="App.loadQuestions(1)">首页</button>';
    html += '<button class="btn btn-sm" ' + (this.practiceCurrentPage <= 1 ? 'disabled' : '') + ' onclick="App.loadQuestions(' + (this.practiceCurrentPage - 1) + ')">上一页</button>';
    html += '<span class="page-info">第 ' + this.practiceCurrentPage + ' / ' + this.practiceTotalPages + ' 页</span>';
    html += '<button class="btn btn-sm" ' + (this.practiceCurrentPage >= this.practiceTotalPages ? 'disabled' : '') + ' onclick="App.loadQuestions(' + (this.practiceCurrentPage + 1) + ')">下一页</button>';
    html += '<button class="btn btn-sm" ' + (this.practiceCurrentPage >= this.practiceTotalPages ? 'disabled' : '') + ' onclick="App.loadQuestions(' + this.practiceTotalPages + ')">末页</button>';
    container.innerHTML = html;
  },

  // ==========================================================
  // 模拟考试
  // ==========================================================

  examTimer: null,
  examTimeLeft: 0,
  examQuestions: [],
  examAnswers: {},
  examId: null,
  examCurrentIndex: 0,

  async showExamSetup() {
    // 隐藏考试界面和结果
    document.getElementById('exam-setup').style.display = '';
    document.getElementById('exam-interface').style.display = 'none';
    document.getElementById('exam-result').style.display = 'none';
    document.getElementById('exam-review').style.display = 'none';
    // 加载真题列表
    try {
      var papers = await this.api('/api/exam-papers');
      var list = papers.papers || papers || [];
      var modeSelect = document.getElementById('exam-mode');
      modeSelect.innerHTML = '<option value="0">随机组卷</option>';
      for (var i = 0; i < list.length; i++) {
        modeSelect.innerHTML += '<option value="' + (list[i].year || list[i].id) + '">' +
          this.escapeHtml(list[i].name || list[i].year + '年真题') + '</option>';
      }
    } catch (e) {}
    // 清理考试状态
    this.clearExamState();
  },

  clearExamState() {
    if (this.examTimer) {
      clearInterval(this.examTimer);
      this.examTimer = null;
    }
    this.examTimeLeft = 0;
    this.examQuestions = [];
    this.examAnswers = {};
    this.examId = null;
    this.examCurrentIndex = 0;
  },

  async startExam() {
    var subject = document.getElementById('exam-subject').value;
    var modeVal = document.getElementById('exam-mode').value;
    var url = '/api/exam/start?subject=' + encodeURIComponent(subject);
    if (modeVal === '1') {
      url += '&use_real=1&year=2024';
    } else if (modeVal === '2') {
      url += '&use_real=1&year=2023';
    }
    try {
      var data = await this.api(url);
      this.examId = data.exam_id || data.id;
      this.examQuestions = data.questions || [];
      this.examTimeLeft = data.duration || 90 * 60; // 后端返回秒数
      this.examAnswers = {};
      this.examCurrentIndex = 0;
      if (!this.examQuestions.length) {
        this.showToast('暂无可用题目', 'warning');
        return;
      }
      // 切换界面
      document.getElementById('exam-setup').style.display = 'none';
      document.getElementById('exam-interface').style.display = '';
      document.getElementById('exam-result').style.display = 'none';
      document.getElementById('exam-review').style.display = 'none';
      var infoText = '共 ' + this.examQuestions.length + ' 题';
      if (data.year && data.year !== '随机组卷') infoText += ' | ' + data.year + '年真题';
      infoText += ' | ' + (data.subject || subject || '综合');
      document.getElementById('exam-info-text').textContent = infoText;
      this.renderExamQuestion(0);
      this.renderAnswerSheet();
      this.startExamTimer();
    } catch (e) {
      console.error(e);
      this.showToast('开始考试失败', 'error');
    }
  },

  startExamTimer() {
    var self = this;
    if (this.examTimer) clearInterval(this.examTimer);
    this.examTimer = setInterval(function () {
      self.examTimeLeft--;
      if (self.examTimeLeft <= 0) {
        clearInterval(self.examTimer);
        self.examTimer = null;
        self.showToast('考试时间到，系统将自动交卷', 'warning');
        setTimeout(function () { self.submitExam(); }, 1500);
      }
      self.updateExamTimerDisplay();
    }, 1000);
  },

  updateExamTimerDisplay() {
    var m = Math.floor(this.examTimeLeft / 60);
    var s = this.examTimeLeft % 60;
    document.getElementById('exam-time-display').textContent =
      String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  },

  renderExamQuestion(index) {
    this.examCurrentIndex = index;
    var q = this.examQuestions[index];
    if (!q) return;
    var area = document.getElementById('exam-question-area');
    var typeLabels = { single: '单选题', multi: '多选题', multiple: '多选题', judge: '判断题' };
    var typeLabel = typeLabels[q.type] || '单选题';
    var html = '<div class="question-card">';
    html += '<div class="question-header">';
    html += '<span class="question-number">第 ' + (index + 1) + ' / ' + this.examQuestions.length + ' 题</span>';
    html += '<span class="question-type">' + typeLabel + '</span>';
    html += '</div>';
    html += '<div class="question-stem">' + this.escapeHtml(q.question || q.stem || '') + '</div>';

    // 处理选项
    var options = q.options || [];
    var optionKeys = [];
    var optionTexts = [];
    if (Array.isArray(options)) {
      for (var k = 0; k < options.length; k++) {
        if (typeof options[k] === 'string') {
          optionKeys.push(String.fromCharCode(65 + k));
          optionTexts.push(options[k]);
        } else if (options[k] && options[k].key) {
          optionKeys.push(options[k].key);
          optionTexts.push(options[k].text || '');
        }
      }
    } else if (typeof options === 'object') {
      var sortedKeys = Object.keys(options).sort();
      for (var k = 0; k < sortedKeys.length; k++) {
        optionKeys.push(sortedKeys[k]);
        optionTexts.push(options[sortedKeys[k]]);
      }
    }

    if (optionKeys.length) {
      html += '<div class="question-options">';
      var isMulti = (q.type === 'multi' || q.type === 'multiple');
      var inputType = isMulti ? 'checkbox' : 'radio';
      var currentAnswer = this.examAnswers[q.id] || '';
      for (var i = 0; i < optionKeys.length; i++) {
        var checked = '';
        if (isMulti) {
          if (currentAnswer.indexOf(optionKeys[i]) !== -1) checked = 'checked';
        } else {
          if (currentAnswer === optionKeys[i]) checked = 'checked';
        }
        html += '<label class="option-item ' + (isMulti ? 'option-checkbox' : 'option-radio') + '">';
        html += '<input type="' + inputType + '" name="exam-answer" value="' + optionKeys[i] + '" ' + checked + ' onchange="App.onExamOptionSelect(this)">';
        html += '<span class="option-label">' + optionKeys[i] + '</span>';
        html += '<span class="option-text">' + this.escapeHtml(optionTexts[i] || '') + '</span>';
        html += '</label>';
      }
      html += '</div>';
    }
    // 导航
    html += '<div class="exam-nav-btns">';
    html += '<button class="btn btn-outline" onclick="App.examPrevQuestion()" ' + (index === 0 ? 'disabled' : '') + '>上一题</button>';
    html += '<button class="btn btn-outline" onclick="App.examNextQuestion()" ' + (index >= this.examQuestions.length - 1 ? 'disabled' : '') + '>下一题</button>';
    html += '</div>';
    html += '</div>';
    area.innerHTML = html;
    this.updateAnswerSheet();
  },

  examPrevQuestion() {
    if (this.examCurrentIndex > 0) {
      this.saveExamCurrentAnswer();
      this.renderExamQuestion(this.examCurrentIndex - 1);
    }
  },

  examNextQuestion() {
    if (this.examCurrentIndex < this.examQuestions.length - 1) {
      this.saveExamCurrentAnswer();
      this.renderExamQuestion(this.examCurrentIndex + 1);
    }
  },

  onExamOptionSelect(el) {
    // 保存当前答案
    this.saveExamCurrentAnswer();
  },

  saveExamCurrentAnswer() {
    var q = this.examQuestions[this.examCurrentIndex];
    if (!q) return;
    var checkboxes = document.querySelectorAll('input[name="exam-answer"]:checked');
    if (checkboxes.length) {
      var vals = [];
      for (var i = 0; i < checkboxes.length; i++) vals.push(checkboxes[i].value);
      this.examAnswers[q.id] = vals.sort().join('');
    } else {
      this.examAnswers[q.id] = '';
    }
    this.updateAnswerSheet();
  },

  renderAnswerSheet() {
    var container = document.getElementById('exam-answer-sheet');
    var html = '<div class="answer-sheet"><h4>答题卡</h4><div class="sheet-grid">';
    for (var i = 0; i < this.examQuestions.length; i++) {
      var q = this.examQuestions[i];
      var answered = this.examAnswers[q.id] && this.examAnswers[q.id].length > 0;
      var active = i === this.examCurrentIndex;
      html += '<div class="sheet-item' + (answered ? ' answered' : '') + (active ? ' current' : '') +
        '" onclick="App.examJumpTo(' + i + ')">' + (i + 1) + '</div>';
    }
    html += '</div></div>';
    container.innerHTML = html;
  },

  updateAnswerSheet() {
    var items = document.querySelectorAll('.sheet-item');
    for (var i = 0; i < items.length; i++) {
      var q = this.examQuestions[i];
      var answered = this.examAnswers[q.id] && this.examAnswers[q.id].length > 0;
      if (answered) {
        items[i].classList.add('answered');
      } else {
        items[i].classList.remove('answered');
      }
      if (i === this.examCurrentIndex) {
        items[i].classList.add('current');
      } else {
        items[i].classList.remove('current');
      }
    }
  },

  examJumpTo(index) {
    this.saveExamCurrentAnswer();
    this.renderExamQuestion(index);
  },

  async submitExam() {
    this.saveExamCurrentAnswer();
    // 检查是否有未答题目
    var unanswered = 0;
    for (var i = 0; i < this.examQuestions.length; i++) {
      var q = this.examQuestions[i];
      if (!this.examAnswers[q.id] || !this.examAnswers[q.id].length) unanswered++;
    }
    if (unanswered > 0) {
      if (!confirm('还有 ' + unanswered + ' 道题未作答，确定要交卷吗？')) return;
    } else {
      if (!confirm('确定要提交试卷吗？')) return;
    }
    // 停止计时器
    if (this.examTimer) {
      clearInterval(this.examTimer);
      this.examTimer = null;
    }
    // 构建提交数据
    var answersList = [];
    for (var j = 0; j < this.examQuestions.length; j++) {
      var eq = this.examQuestions[j];
      answersList.push({
        question_id: eq.id,
        answer: this.examAnswers[eq.id] || ''
      });
    }
    try {
      var result = await this.api('/api/exam/submit', {
        method: 'POST',
        body: JSON.stringify({
          answers: answersList,
          questions: this.examQuestions.map(function(q) { return q.id; })
        })
      });
      // 显示结果
      document.getElementById('exam-interface').style.display = 'none';
      this.renderExamResult(result);
    } catch (e) {
      this.showToast('提交失败，请重试', 'error');
    }
  },

  renderExamResult(result) {
    var container = document.getElementById('exam-result');
    container.style.display = '';
    var score = result.score || 0;
    var total = result.total || this.examQuestions.length;
    var accuracy = result.accuracy != null ? result.accuracy : (total > 0 ? Math.round(score / total * 100) : 0);
    var passed = accuracy >= 60;
    var html = '<div class="result-card ' + (passed ? 'result-pass' : 'result-fail') + '">';
    html += '<div class="result-icon">' + (passed ? '\uD83C\uDF89' : '\uD83D\uDE14') + '</div>';
    html += '<h2>' + (passed ? '恭喜通过！' : '继续加油！') + '</h2>';
    html += '<div class="result-score">' + score + ' / ' + total + '</div>';
    html += '<div class="result-accuracy">正确率：' + accuracy + '%</div>';
    if (result.time_used) {
      html += '<div class="result-time">用时：' + result.time_used + '</div>';
    }
    html += '<div class="result-actions">';
    html += '<button class="btn btn-primary" onclick="App.showExamReview()">查看回顾</button>';
    html += '<button class="btn btn-outline" onclick="App.showExamSetup()">再来一次</button>';
    html += '</div>';
    html += '</div>';
    container.innerHTML = html;
    // 存储详情以便回顾
    this._examResultDetail = result;
  },

  _examResultDetail: null,

  showExamReview() {
    var container = document.getElementById('exam-review');
    container.style.display = '';
    var detail = this._examResultDetail;
    if (!detail) {
      container.innerHTML = '<div class="empty-state">暂无回顾数据</div>';
      return;
    }
    var details = detail.details || [];
    if (!details.length) {
      container.innerHTML = '<div class="empty-state">暂无答题详情</div>';
      return;
    }
    var html = '<h3>考试回顾</h3>';
    for (var i = 0; i < details.length; i++) {
      var d = details[i];
      var isCorrect = d.correct || d.is_correct;
      html += '<div class="review-item ' + (isCorrect ? 'review-correct' : 'review-wrong') + '">';
      html += '<div class="review-header">';
      html += '<span class="review-num">第 ' + (i + 1) + ' 题</span>';
      html += '<span class="review-status">' + (isCorrect ? '\u2705 正确' : '\u274C 错误') + '</span>';
      html += '</div>';
      html += '<div class="review-stem">' + this.escapeHtml(d.question || d.stem || '') + '</div>';
      html += '<div class="review-answer"><strong>你的答案：</strong>' + this.escapeHtml(d.user_answer || '未作答') + '</div>';
      html += '<div class="review-correct-answer"><strong>正确答案：</strong>' + this.escapeHtml(d.correct_answer || '') + '</div>';
      if (d.explanation) {
        html += '<div class="review-explanation"><strong>解析：</strong>' + this.escapeHtml(d.explanation) + '</div>';
      }
      html += '</div>';
    }
    container.innerHTML = html;
    // 滚动到回顾区域
    container.scrollIntoView({ behavior: 'smooth' });
  },

  // ==========================================================
  // 错题本
  // ==========================================================

  wrongPage: 1,

  async loadWrong() {
    this.wrongPage = 1;
    await this.loadWrongPage(1);
  },

  async loadWrongPage(page) {
    this.wrongPage = page;
    var container = document.getElementById('wrong-list');
    container.innerHTML = '<div class="loading">加载中...</div>';
    try {
      var params = new URLSearchParams();
      params.set('page', page);
      var subject = document.getElementById('wrong-subject').value;
      if (subject) params.set('subject', subject);
      var data = await this.api('/api/wrong-questions?' + params.toString());
      var questions = data.questions || [];
      if (!questions.length) {
        container.innerHTML = '<div class="empty-state">暂无错题</div>';
        document.getElementById('wrong-pagination').innerHTML = '';
        return;
      }
      var html = '';
      for (var i = 0; i < questions.length; i++) {
        var q = questions[i];
        html += '<div class="wrong-item">';
        html += '<div class="wrong-question">';
        html += '<span class="wrong-num">' + ((page - 1) * 10 + i + 1) + '.</span> ';
        html += this.escapeHtml(q.question || q.stem || '');
        html += '</div>';
        html += '<div class="wrong-meta">';
        html += '<span>科目：' + this.escapeHtml(q.subject_name || q.subject || '--') + '</span>';
        html += '<span>难度：' + this.formatDifficulty(q.difficulty) + '</span>';
        html += '<span>错误次数：' + (q.wrong_count || 1) + '</span>';
        html += '</div>';
        html += '<div class="wrong-actions">';
        html += '<button class="btn btn-sm btn-primary" onclick="App.redoWrong(\'' + q.id + '\')">重做</button>';
        html += '<button class="btn btn-sm btn-danger" onclick="App.deleteWrong(\'' + q.id + '\')">删除</button>';
        html += '</div>';
        html += '</div>';
      }
      container.innerHTML = html;
      // 分页
      var totalPages = data.total_pages || 1;
      var pagHtml = '';
      pagHtml += '<button class="btn btn-sm" ' + (page <= 1 ? 'disabled' : '') + ' onclick="App.loadWrongPage(1)">首页</button>';
      pagHtml += '<button class="btn btn-sm" ' + (page <= 1 ? 'disabled' : '') + ' onclick="App.loadWrongPage(' + (page - 1) + ')">上一页</button>';
      pagHtml += '<span class="page-info">第 ' + page + ' / ' + totalPages + ' 页</span>';
      pagHtml += '<button class="btn btn-sm" ' + (page >= totalPages ? 'disabled' : '') + ' onclick="App.loadWrongPage(' + (page + 1) + ')">下一页</button>';
      pagHtml += '<button class="btn btn-sm" ' + (page >= totalPages ? 'disabled' : '') + ' onclick="App.loadWrongPage(' + totalPages + ')">末页</button>';
      document.getElementById('wrong-pagination').innerHTML = pagHtml;
    } catch (e) {
      container.innerHTML = '<div class="empty-state">加载错题失败</div>';
    }
  },

  async redoWrong(qid) {
    try {
      var data = await this.api('/api/question/' + qid);
      var q = data.question || data;
      if (!q) {
        this.showToast('获取题目失败', 'error');
        return;
      }
      var typeLabels = { single: '单选题', multiple: '多选题', judge: '判断题' };
      var typeLabel = typeLabels[q.type] || '单选题';
      var content = '<div class="modal-question">';
      content += '<div class="question-stem">' + this.escapeHtml(q.question || q.stem || '') + '</div>';
      var options = q.options || [];
      if (options.length) {
        content += '<div class="question-options">';
        var labels = ['A', 'B', 'C', 'D', 'E', 'F'];
        var isMulti = q.type === 'multiple';
        for (var i = 0; i < options.length; i++) {
          content += '<label class="option-item ' + (isMulti ? 'option-checkbox' : 'option-radio') + '">';
          content += '<input type="' + (isMulti ? 'checkbox' : 'radio') + '" name="redo-answer" value="' + labels[i] + '">';
          content += '<span class="option-label">' + labels[i] + '</span>';
          content += '<span class="option-text">' + this.escapeHtml(options[i]) + '</span>';
          content += '</label>';
        }
        content += '</div>';
      }
      content += '<div class="redo-feedback" id="redo-feedback" style="display:none;"></div>';
      content += '</div>';
      var footer = '<button class="btn btn-primary" onclick="App.submitRedo(' + qid + ')">提交</button>';
      footer += '<button class="btn btn-outline" onclick="App.closeModal()">关闭</button>';
      this.showModal('重做错题 - ' + typeLabel, content, footer);
      // 存储正确答案
      window._redoCorrectAnswer = q.answer || '';
      window._redoType = q.type || 'single';
    } catch (e) {
      this.showToast('获取题目失败', 'error');
    }
  },

  submitRedo(qid) {
    var checkboxes = document.querySelectorAll('input[name="redo-answer"]:checked');
    if (!checkboxes.length) {
      this.showToast('请选择答案', 'warning');
      return;
    }
    var vals = [];
    for (var i = 0; i < checkboxes.length; i++) vals.push(checkboxes[i].value);
    var answer = vals.sort().join('');
    var correctAnswer = window._redoCorrectAnswer || '';
    var isCorrect = answer === correctAnswer;
    var fb = document.getElementById('redo-feedback');
    if (fb) {
      fb.style.display = 'block';
      fb.className = 'redo-feedback ' + (isCorrect ? 'feedback-correct' : 'feedback-wrong');
      fb.innerHTML = '<strong>' + (isCorrect ? '\u2705 回答正确！' : '\u274C 回答错误') + '</strong>';
      fb.innerHTML += '<br><strong>正确答案：</strong>' + App.escapeHtml(correctAnswer);
    }
    // 禁用选项
    var inputs = document.querySelectorAll('input[name="redo-answer"]');
    for (var j = 0; j < inputs.length; j++) inputs[j].disabled = true;
  },

  async deleteWrong(qid) {
    if (!confirm('确定要删除这道错题吗？')) return;
    try {
      await this.api('/api/wrong-questions/' + qid, { method: 'DELETE' });
      this.showToast('删除成功', 'success');
      this.loadWrongPage(this.wrongPage);
    } catch (e) {}
  },

  // ==========================================================
  // 学习统计
  // ==========================================================

  subjectChart: null,
  dailyStatsChart: null,

  async loadStats() {
    try {
      var stats = await this.api('/api/stats');
      this.renderSubjectChart(stats);
      this.renderChapterMastery(stats);
      this.renderDailyStatsChart(stats);
    } catch (e) {
      document.getElementById('stats-chapter-mastery').innerHTML = '<div class="empty-state">加载统计失败</div>';
    }
  },

  renderSubjectChart(stats) {
    if (this.subjectChart) this.subjectChart.destroy();
    var ctx = document.getElementById('stats-subject-chart');
    if (!ctx) return;
    var subjects = stats.subjects || [];
    if (!subjects.length) {
      subjects = [
        { name: '经济基础知识', accuracy: 0 },
        { name: '人力资源管理', accuracy: 0 }
      ];
    }
    var labels = [];
    var data = [];
    for (var i = 0; i < subjects.length; i++) {
      labels.push(subjects[i].name || '');
      data.push(subjects[i].accuracy || 0);
    }
    this.subjectChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: '正确率 (%)',
          data: data,
          backgroundColor: ['rgba(74,144,217,0.7)', 'rgba(80,200,120,0.7)'],
          borderColor: ['#4A90D9', '#50C878'],
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, max: 100, ticks: { callback: function(v) { return v + '%'; } } }
        },
        plugins: {
          legend: { display: false }
        }
      }
    });
  },

  renderChapterMastery(stats) {
    var container = document.getElementById('stats-chapter-mastery');
    var chapters = stats.chapters || [];
    if (!chapters.length) {
      container.innerHTML = '<div class="empty-state">暂无章节数据</div>';
      return;
    }
    // 按掌握度升序排序（薄弱章节在前）
    chapters.sort(function(a, b) { return (a.accuracy || 0) - (b.accuracy || 0); });
    var html = '<div class="mastery-list">';
    for (var i = 0; i < chapters.length; i++) {
      var ch = chapters[i];
      var accuracy = ch.accuracy || 0;
      var isWeak = accuracy < 60;
      var barColor = isWeak ? '#E74C3C' : (accuracy < 80 ? '#F5A623' : '#50C878');
      html += '<div class="mastery-item">';
      html += '<div class="mastery-name">' + this.escapeHtml(ch.name || ch.chapter_name || '') + '</div>';
      html += '<div class="mastery-bar-bg">';
      html += '<div class="mastery-bar-fill" style="width:' + accuracy + '%; background:' + barColor + ';"></div>';
      html += '</div>';
      html += '<div class="mastery-value" style="color:' + barColor + ';">' + accuracy + '%</div>';
      html += '</div>';
    }
    html += '</div>';
    container.innerHTML = html;
  },

  renderDailyStatsChart(stats) {
    if (this.dailyStatsChart) this.dailyStatsChart.destroy();
    var ctx = document.getElementById('stats-daily-chart');
    if (!ctx) return;
    var daily = stats.daily_stats || [];
    var labels = [];
    var data = [];
    for (var i = 0; i < daily.length; i++) {
      labels.push(daily[i].date || '');
      data.push(daily[i].total || 0);
    }
    if (!labels.length) {
      var today = new Date();
      for (var d = 6; d >= 0; d--) {
        var dt = new Date(today);
        dt.setDate(dt.getDate() - d);
        labels.push((dt.getMonth() + 1) + '/' + dt.getDate());
        data.push(0);
      }
    }
    this.dailyStatsChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: '答题数量',
          data: data,
          borderColor: '#50C878',
          backgroundColor: 'rgba(80,200,120,0.1)',
          fill: true,
          tension: 0.3,
          pointRadius: 4,
          pointBackgroundColor: '#50C878'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: { beginAtZero: true, ticks: { stepSize: 1 } }
        }
      }
    });
  }
};

// ---- 页面加载完成后初始化 ----
document.addEventListener('DOMContentLoaded', function () {
  App.init();
});
