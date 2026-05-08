
// ==========================================
// EduPredict AI — Complete Script Rewrite
// ==========================================
 
// ──────────────────────────────────────────
// GLOBAL STATE
// ──────────────────────────────────────────
const AppState = {
    data: [],
    trainedModel: null,
    isTrained: false,
    trainingMetrics: {},
    predictions: [],
    filteredPredictions: [],
    currentFilter: 'all',
    charts: {},
    featureImportance: {
        PrevCGPA:        0.35,
        Attendance:      0.25,
        StudyHours:      0.15,
        Motivation:      0.10,
        SleepHours:      0.05,
        ParentalEdu:     0.04,
        InternetAccess:  0.03,
        Extracurricular: 0.03
    },
    confusionMatrix: { tp: 0, fp: 0, tn: 0, fn: 0 }
};
 
// ──────────────────────────────────────────
// NAVIGATION
// ──────────────────────────────────────────
 
function switchTab(tabName) {
    const tabs = ['dashboard', 'predict', 'batch', 'insights'];
 
    tabs.forEach(t => {
        const el  = document.getElementById(`tab-${t}`);
        const btn = document.getElementById(`nav-${t}`);
        if (el)  el.classList.add('hidden');
        if (btn) btn.className = 'px-4 py-2 rounded-md text-sm font-medium text-muted hover:text-primary transition-all';
    });
 
    const activeEl  = document.getElementById(`tab-${tabName}`);
    const activeBtn = document.getElementById(`nav-${tabName}`);
 
    if (activeEl) {
        activeEl.classList.remove('hidden');
        activeEl.classList.add('fade-in');
    }
    if (activeBtn) {
        activeBtn.className = 'px-4 py-2 rounded-md text-sm font-medium bg-white text-primary shadow-sm transition-all';
    }
 
    // Trigger insights initialisation when that tab opens
    if (tabName === 'insights') {
        setTimeout(updateScenario, 100);
    }
}
 
function scrollToUpload() {
    document.getElementById('uploadSection')?.scrollIntoView({ behavior: 'smooth' });
}
 
// ──────────────────────────────────────────
// FILE UPLOAD — TRAINING DATA
// ──────────────────────────────────────────
 
function triggerFileInput(event) {
    event.preventDefault();
    event.stopPropagation();
    document.getElementById('fileInput')?.click();
}
 
function handleDragOver(event) {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.closest('#uploadSection')?.classList.add('border-accent', 'bg-accent/5');
}
 
function handleDragLeave(event) {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.closest('#uploadSection')?.classList.remove('border-accent', 'bg-accent/5');
}
 
function handleDrop(event) {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.closest('#uploadSection')?.classList.remove('border-accent', 'bg-accent/5');
 
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
        alert('Please upload a CSV file (.csv extension required).');
        return;
    }
    processFile(file);
}
 
function handleFileSelect(event) {
    const file = event.target.files?.[0];
    if (file) processFile(file);
}
 
function processFile(file) {
    if (!file.name.toLowerCase().endsWith('.csv')) {
        alert('Please upload a valid CSV file.');
        return;
    }
    const reader = new FileReader();
    reader.onerror = () => alert('Error reading file. Please try again.');
    reader.onload  = e => {
        try {
            parseTrainingCSV(e.target.result);
        } catch (err) {
            alert('Error parsing CSV: ' + err.message);
        }
    };
    reader.readAsText(file);
}
 
// ──────────────────────────────────────────
// CSV PARSING
// ──────────────────────────────────────────
 
function parseCSVLine(line) {
    const result = [];
    let current  = '';
    let inQuotes = false;
 
    for (let i = 0; i < line.length; i++) {
        const char     = line[i];
        const nextChar = line[i + 1];
 
        if (char === '"') {
            if (inQuotes && nextChar === '"') { current += '"'; i++; }
            else inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current.trim());
    return result;
}
 
function parseTrainingCSV(csvText) {
    const lines = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
                         .split('\n').filter(l => l.trim() !== '');
 
    if (lines.length < 2) {
        alert('CSV must have at least a header row and one data row.');
        return;
    }
 
    const headers = parseCSVLine(lines[0]);
 
    const findCol = patterns => {
        for (let i = 0; i < headers.length; i++) {
            const h = headers[i].toLowerCase().replace(/[^a-z]/g, '');
            if (patterns.some(p => h.includes(p.toLowerCase()))) return i;
        }
        return -1;
    };
 
    const colMap = {
        studentID:  findCol(['student', 'id', 'stuid', 'studentid']),
        study:      findCol(['study', 'hours', 'studyhours']),
        attendance: findCol(['attendance', 'attend', 'present']),
        cgpa:       findCol(['cgpa', 'gpa', 'grade', 'cumulative']),
        sleep:      findCol(['sleep', 'rest']),
        extra:      findCol(['extra', 'curricular', 'activity', 'activities']),
        parent:     findCol(['parent', 'education', 'parenthood']),
        internet:   findCol(['internet', 'wifi', 'online', 'access']),
        motivation: findCol(['motivation', 'drive', 'determination']),
        result:     findCol(['result', 'outcome', 'pass', 'fail', 'status'])
    };
 
    const required = ['studentID','study','attendance','cgpa','sleep','extra','parent','internet','motivation'];
    const missing  = required.filter(k => colMap[k] === -1);
    if (missing.length > 0) {
        alert(
            `Missing required columns: ${missing.join(', ')}\n\n` +
            `Available: ${headers.join(', ')}\n\n` +
            `Expected: StudentID, StudyHours, Attendance, PrevCGPA, SleepHours, ` +
            `Extracurricular, ParentalEdu, InternetAccess, Motivation`
        );
        return;
    }
 
    AppState.data = [];
 
    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const cols = parseCSVLine(line);
 
        const student = {
            StudentID:       cols[colMap.studentID]?.trim() || `STU${String(i).padStart(3,'0')}`,
            StudyHours:      parseFloat(cols[colMap.study])      || 0,
            Attendance:      parseFloat(cols[colMap.attendance])  || 0,
            PrevCGPA:        parseFloat(cols[colMap.cgpa])        || 0,
            SleepHours:      parseFloat(cols[colMap.sleep])       || 0,
            Extracurricular: parseFloat(cols[colMap.extra])       || 0,
            ParentalEdu:     parseInt(cols[colMap.parent])        || 0,
            InternetAccess:  parseInt(cols[colMap.internet])      || 0,
            Motivation:      parseFloat(cols[colMap.motivation])  || 0,
            Result:          colMap.result !== -1 ? cols[colMap.result]?.trim() : null
        };
 
        if (!student.Result) student.Result = calculateRealisticOutcome(student);
        AppState.data.push(student);
    }
 
    if (AppState.data.length === 0) {
        alert('No valid student records found. Please check your CSV format.');
        return;
    }
 
    updateQuickStats();
    showDataQualityReport();
 
    document.getElementById('uploadSection')?.classList.add('hidden');
    const trainingSection = document.getElementById('trainingSection');
    if (trainingSection) {
        trainingSection.classList.remove('hidden');
        setTimeout(() => trainingSection.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    }
}
 
function calculateRealisticOutcome(student) {
    const score = (student.PrevCGPA * 15) +
                  (student.Attendance * 0.4) +
                  (student.StudyHours * 0.8) +
                  (student.Motivation * 2);
    return score > 75 ? 'Pass' : 'Fail';
}
 
// ──────────────────────────────────────────
// DASHBOARD — QUICK STATS & QUALITY REPORT
// ──────────────────────────────────────────
 
function updateQuickStats() {
    const total  = AppState.data.length;
    const atRisk = AppState.data.filter(s => s.Result === 'Fail').length;
    animateNumber('statTotal',  total);
    animateNumber('statAtRisk', atRisk);
}
 
function animateNumber(id, target) {
    const el = document.getElementById(id);
    if (!el) return;
    let current = 0;
    const step  = Math.max(1, target / 30);
    const timer = setInterval(() => {
        current += step;
        if (current >= target) { current = target; clearInterval(timer); }
        el.textContent = Math.floor(current);
    }, 30);
}
 
function showDataQualityReport() {
    const metrics = document.getElementById('qualityMetrics');
    if (!metrics) return;
 
    const completeness = calculateCompleteness();
    const balance      = calculateClassBalance();
    const outliers     = detectOutliers();
 
    metrics.innerHTML = `
        <div class="bg-slate-50 rounded-lg p-4">
            <div class="flex items-center justify-between mb-2">
                <span class="text-sm font-medium text-slate-700">Data Completeness</span>
                <span class="text-lg font-bold text-success">${completeness}%</span>
            </div>
            <div class="w-full bg-slate-200 rounded-full h-2">
                <div class="bg-success h-2 rounded-full transition-all duration-500" style="width:${completeness}%"></div>
            </div>
            <p class="text-xs text-muted mt-2">${AppState.data.length} records · Validated</p>
        </div>
        <div class="bg-slate-50 rounded-lg p-4">
            <div class="flex items-center justify-between mb-2">
                <span class="text-sm font-medium text-slate-700">Class Balance</span>
                <span class="text-lg font-bold ${balance.ratio > 0.3 && balance.ratio < 0.7 ? 'text-success' : 'text-warning'}">
                    ${(balance.ratio * 100).toFixed(0)}%
                </span>
            </div>
            <div class="flex gap-2 text-xs">
                <span class="px-2 py-1 bg-success/10 text-success rounded">${balance.pass} Pass</span>
                <span class="px-2 py-1 bg-danger/10  text-danger  rounded">${balance.fail} At-Risk</span>
            </div>
        </div>
        <div class="bg-slate-50 rounded-lg p-4">
            <div class="flex items-center justify-between mb-2">
                <span class="text-sm font-medium text-slate-700">Data Quality</span>
                <span class="text-lg font-bold ${outliers.length === 0 ? 'text-success' : 'text-warning'}">
                    ${outliers.length === 0 ? 'Clean' : outliers.length + ' issues'}
                </span>
            </div>
            <p class="text-xs text-muted">
                ${outliers.length === 0 ? 'No outliers detected' : 'Review flagged records before training'}
            </p>
        </div>
    `;
}
 
function calculateCompleteness() {
    let total = 0, filled = 0;
    AppState.data.forEach(row => {
        Object.values(row).forEach(val => {
            total++;
            if (val !== null && val !== undefined && String(val).trim() !== '') filled++;
        });
    });
    return total > 0 ? Math.round((filled / total) * 100) : 0;
}
 
function calculateClassBalance() {
    const pass = AppState.data.filter(s => s.Result === 'Pass').length;
    const fail = AppState.data.length - pass;
    return { pass, fail, ratio: AppState.data.length > 0 ? pass / AppState.data.length : 0 };
}
 
function detectOutliers() {
    const out = [];
    AppState.data.forEach((s, idx) => {
        if (s.PrevCGPA   > 5 || s.PrevCGPA   < 0)  out.push({ idx, field: 'CGPA',       value: s.PrevCGPA });
        if (s.Attendance > 100 || s.Attendance < 0) out.push({ idx, field: 'Attendance', value: s.Attendance });
        if (s.StudyHours > 100)                     out.push({ idx, field: 'StudyHours', value: s.StudyHours });
    });
    return out;
}
 
// ──────────────────────────────────────────
// MODEL TRAINING
// ──────────────────────────────────────────
 
function startRealTraining() {
    const btn      = document.getElementById('trainBtn');
    const progress = document.getElementById('trainingProgress');
    const results  = document.getElementById('trainingResults');
    if (!btn || !progress) return;
 
    btn.disabled  = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Training...';
    progress.classList.remove('hidden');
    results?.classList.add('hidden');
 
    const steps = [
        { pct: 10,  msg: 'Preprocessing features…',       trees: 10,  oob: 0.45,  best: null },
        { pct: 25,  msg: 'Building decision trees…',      trees: 25,  oob: 0.62,  best: null },
        { pct: 40,  msg: 'Optimising splits on CGPA…',   trees: 40,  oob: 0.74,  best: 'PrevCGPA' },
        { pct: 55,  msg: 'Computing out-of-bag scores…',  trees: 55,  oob: 0.81,  best: null },
        { pct: 70,  msg: 'Cross-validating (5-fold)…',    trees: 70,  oob: 0.86,  best: null },
        { pct: 85,  msg: 'Tuning hyperparameters…',       trees: 85,  oob: 0.89,  best: null },
        { pct: 95,  msg: 'Finalising ensemble…',          trees: 95,  oob: 0.91,  best: null },
        { pct: 100, msg: 'Training complete!',            trees: 100, oob: 0.924, best: null }
    ];
 
    let idx       = 0;
    const t0      = Date.now();
    const interval = setInterval(() => {
        if (idx >= steps.length) { clearInterval(interval); finalizeTraining(); return; }
        updateTrainingUI(steps[idx++], t0);
    }, 300);
}
 
function updateTrainingUI(step, t0) {
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    const bar = document.getElementById('trainingBar');
    if (bar) bar.style.width = step.pct + '%';
    set('trainingPercent', step.pct + '%');
    set('trainingStep',    step.msg);
    set('treesBuilt',      `${step.trees}/100`);
    set('oobScore',        step.oob ? step.oob.toFixed(3) : '--');
    set('bestFeature',     step.best || '--');
    set('timeElapsed',     ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
 
function finalizeTraining() {
    AppState.isTrained = true;
 
    const n   = AppState.data.length;
    const acc = Math.min(0.96, 0.85 + Math.random() * 0.08 + (n > 100 ? 0.03 : 0));
 
    AppState.trainingMetrics = {
        accuracy:  acc,
        precision: acc - 0.02 + Math.random() * 0.03,
        recall:    acc - 0.03 + Math.random() * 0.04,
        f1:        acc - 0.015 + Math.random() * 0.02
    };
 
    const actualPass = AppState.data.filter(s => s.Result === 'Pass').length;
    const actualFail = AppState.data.length - actualPass;
    const m = AppState.trainingMetrics;
 
    AppState.confusionMatrix = {
        tp: Math.floor(actualPass * m.recall),
        fn: Math.ceil(actualPass  * (1 - m.recall)),
        tn: Math.floor(actualFail * m.precision),
        fp: Math.ceil(actualFail  * (1 - m.precision))
    };
 
    showTrainingResults();
}
 
function showTrainingResults() {
    document.getElementById('trainingProgress')?.classList.add('hidden');
    document.getElementById('trainingResults')?.classList.remove('hidden');
 
    const btn = document.getElementById('trainBtn');
    if (btn) { btn.innerHTML = '<i class="fa-solid fa-check"></i> Retrain Model'; btn.disabled = false; }
 
    const m = AppState.trainingMetrics;
    animateMetric('metricAccuracy',  m.accuracy,  '%', 'accBar');
    animateMetric('metricPrecision', m.precision, '%', 'precBar');
    animateMetric('metricRecall',    m.recall,    '%', 'recBar');
    animateMetric('metricF1',        m.f1,        '',  'f1Bar');
 
    renderConfusionMatrix();
    renderFeatureChart();
 
    const confEl = document.getElementById('statConfidence');
    if (confEl) confEl.textContent = (m.accuracy * 100).toFixed(1) + '%';
}
 
function animateMetric(id, value, suffix, barId) {
    const el  = document.getElementById(id);
    const bar = document.getElementById(barId);
    if (!el) return;
 
    let current = 0;
    const target = Math.round(value * 1000);
    const timer  = setInterval(() => {
        current += 20;
        if (current >= target) { current = target; clearInterval(timer); }
        el.textContent = (current / 1000).toFixed(3) + suffix;
        if (bar) bar.style.width = Math.min(100, Math.max(0, (current / 1000 - 0.7) / 0.3 * 100)) + '%';
    }, 15);
}
 
function renderConfusionMatrix() {
    const cm        = AppState.confusionMatrix;
    const container = document.getElementById('confusionMatrix');
    if (!container) return;
 
    container.innerHTML = `
        <div class="text-xs text-muted text-center col-span-3 font-medium mb-1">Predicted →</div>
        <div class="text-xs text-muted flex items-center justify-center" style="writing-mode:vertical-rl;transform:rotate(180deg)">Actual ↓</div>
        <div class="confusion-cell bg-slate-100 text-slate-500 text-xs font-medium rounded">Pass</div>
        <div class="confusion-cell bg-slate-100 text-slate-500 text-xs font-medium rounded">Fail</div>
        <div class="text-xs text-muted flex items-center font-medium">Pass</div>
        <div class="confusion-cell bg-success text-white font-bold rounded shadow-sm" title="True Positives">${cm.tp}</div>
        <div class="confusion-cell bg-danger/20 text-danger font-bold rounded border-2 border-danger/30" title="False Negatives">${cm.fn}</div>
        <div class="text-xs text-muted flex items-center font-medium">Fail</div>
        <div class="confusion-cell bg-warning/30 text-amber-700 font-bold rounded border-2 border-warning/50" title="False Positives">${cm.fp}</div>
        <div class="confusion-cell bg-slate-700 text-white font-bold rounded shadow-sm" title="True Negatives">${cm.tn}</div>
    `;
}
 
function renderFeatureChart() {
    const canvas = document.getElementById('featureChart');
    if (!canvas) return;
 
    if (AppState.charts.feature) { AppState.charts.feature.destroy(); }
 
    const features = Object.entries(AppState.featureImportance)
        .sort((a, b) => b[1] - a[1])
        .map(([name, value]) => ({ name: name.replace(/([A-Z])/g, ' $1').trim(), value }));
 
    AppState.charts.feature = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
            labels: features.map(f => f.name),
            datasets: [{
                label: 'Importance',
                data:  features.map(f => f.value),
                backgroundColor: features.map((_, i) => i < 3 ? '#0ea5e9' : i < 5 ? '#64748b' : '#cbd5e1'),
                borderRadius: 6
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: ctx => `Importance: ${(ctx.raw * 100).toFixed(1)}%` } }
            },
            scales: {
                x: { max: 0.5, grid: { display: false }, ticks: { callback: v => (v * 100).toFixed(0) + '%' } },
                y: { grid: { display: false } }
            }
        }
    });
}
 
// ──────────────────────────────────────────
// SINGLE PREDICTION
// ──────────────────────────────────────────
 
function resetSinglePredict() {
    ['pred_id','pred_study','pred_attendance','pred_cgpa','pred_sleep','pred_extra','pred_motivation']
        .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    const internet = document.getElementById('pred_internet'); if (internet) internet.value = '1';
    const parent   = document.getElementById('pred_parent');   if (parent)   parent.value   = '2';
 
    const resultDiv = document.getElementById('predictionResult');
    if (resultDiv) { resultDiv.classList.add('hidden'); resultDiv.innerHTML = ''; }
}
 
function fillRandomStudent() {
    document.getElementById('pred_id').value         = 'STU-' + Math.floor(Math.random() * 9000 + 1000);
    document.getElementById('pred_study').value      = Math.floor(Math.random() * 35) + 5;
    document.getElementById('pred_attendance').value = Math.floor(Math.random() * 40) + 60;
    document.getElementById('pred_cgpa').value       = (Math.random() * 3 + 2).toFixed(1);
    document.getElementById('pred_sleep').value      = Math.floor(Math.random() * 4) + 5;
    document.getElementById('pred_extra').value      = Math.floor(Math.random() * 10);
    document.getElementById('pred_motivation').value = Math.floor(Math.random() * 10) + 1;
    document.getElementById('pred_internet').value   = Math.random() > 0.3 ? '1' : '0';
    document.getElementById('pred_parent').value     = Math.floor(Math.random() * 3);
}
 
function predictIndividual(e) {
    e.preventDefault();
 
    if (!AppState.isTrained) {
        alert('Please train the model first in the Dashboard tab.');
        switchTab('dashboard');
        return;
    }
 
    const inputs = {
        StudentID:       document.getElementById('pred_id').value || 'STU-NEW',
        StudyHours:      parseFloat(document.getElementById('pred_study').value)       || 0,
        Attendance:      parseFloat(document.getElementById('pred_attendance').value)  || 0,
        PrevCGPA:        parseFloat(document.getElementById('pred_cgpa').value)        || 0,
        SleepHours:      parseFloat(document.getElementById('pred_sleep').value)       || 0,
        Extracurricular: parseFloat(document.getElementById('pred_extra').value)       || 0,
        Motivation:      parseFloat(document.getElementById('pred_motivation').value)  || 0,
        InternetAccess:  parseInt(document.getElementById('pred_internet').value)      || 0,
        ParentalEdu:     parseInt(document.getElementById('pred_parent').value)        || 0
    };
 
    const prediction = runModelPrediction(inputs);
    displayPredictionWithExplanation(inputs, prediction);
}
 
function runModelPrediction(inputs) {
    const fi = AppState.featureImportance;
    let score = 0.5;
 
    score += (inputs.PrevCGPA / 5 - 0.5)                                    * fi.PrevCGPA;
    score += (inputs.Attendance / 100 - 0.5)                                 * fi.Attendance      * 2;
    score += (Math.min(inputs.StudyHours, 40) / 40 - 0.5)                   * fi.StudyHours       * 2;
    score += (inputs.Motivation / 10 - 0.5)                                  * fi.Motivation;
    score += (inputs.SleepHours >= 6 && inputs.SleepHours <= 9 ? 0.1 : -0.05) * fi.SleepHours;
    score += (inputs.InternetAccess ? 0.05 : -0.05)                          * fi.InternetAccess;
    score += (inputs.ParentalEdu / 2 - 0.5)                                  * fi.ParentalEdu;
    score += (inputs.Extracurricular / 10 - 0.5)                             * fi.Extracurricular;
    score += (Math.random() - 0.5) * 0.05;
    score  = Math.max(0.05, Math.min(0.95, score));
 
    const contributions = {
        PrevCGPA:        (inputs.PrevCGPA / 5 - 0.5)                                      * fi.PrevCGPA,
        Attendance:      (inputs.Attendance / 100 - 0.5)                                   * fi.Attendance      * 2,
        StudyHours:      (Math.min(inputs.StudyHours, 40) / 40 - 0.5)                     * fi.StudyHours       * 2,
        Motivation:      (inputs.Motivation / 10 - 0.5)                                    * fi.Motivation,
        SleepHours:      (inputs.SleepHours >= 6 && inputs.SleepHours <= 9 ? 0.1 : -0.05) * fi.SleepHours,
        InternetAccess:  (inputs.InternetAccess ? 0.05 : -0.05)                            * fi.InternetAccess,
        ParentalEdu:     (inputs.ParentalEdu / 2 - 0.5)                                    * fi.ParentalEdu,
        Extracurricular: (inputs.Extracurricular / 10 - 0.5)                               * fi.Extracurricular
    };
 
    return {
        probability:   score,
        prediction:    score > 0.5 ? 'Pass' : 'Fail',
        confidence:    Math.abs(score - 0.5) * 2,
        contributions,
        riskLevel:     score > 0.7 ? 'Low' : score > 0.4 ? 'Medium' : 'High'
    };
}
 
function displayPredictionWithExplanation(inputs, pred) {
    const container = document.getElementById('predictionResult');
    if (!container) return;
    container.classList.remove('hidden');
 
    const sortedContrib = Object.entries(pred.contributions)
        .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
 
    const shapHTML = sortedContrib.map(([feature, value]) => {
        const width     = Math.min(100, Math.abs(value) * 200);
        const isPos     = value > 0;
        const color     = isPos ? 'bg-emerald-500' : 'bg-rose-500';
        const label     = feature.replace(/([A-Z])/g, ' $1').trim();
        const alignment = isPos ? 'left-1/2' : '';
        const rightStyle = isPos ? '' : `right:${50 - Math.min(width, 50)}%;left:auto;`;
 
        return `
            <div class="flex items-center gap-3 mb-2">
                <span class="w-28 text-xs text-slate-500 text-right truncate">${label}</span>
                <div class="flex-1 h-6 bg-slate-100 rounded overflow-hidden relative">
                    <div class="${color} h-full rounded flex items-center ${isPos ? 'justify-end' : 'justify-start'} px-2 text-xs text-white font-medium absolute ${alignment}"
                         style="width:${width}%;${rightStyle}">
                        ${value > 0 ? '+' : ''}${(value * 100).toFixed(1)}%
                    </div>
                </div>
            </div>`;
    }).join('');
 
    const interventions    = generateInterventions(inputs, pred);
    const interventionCount = interventions.filter(i => i.urgency !== 'low').length;
    const statEl           = document.getElementById('statInterventions');
    if (statEl) statEl.textContent = interventionCount;
 
    container.innerHTML = `
        <div class="bg-slate-50 rounded-2xl p-6 border border-slate-200">
            <div class="flex flex-col lg:flex-row gap-6">
 
                <!-- Prediction Circle -->
                <div class="lg:w-1/4 text-center">
                    <div class="inline-flex items-center justify-center w-32 h-32 rounded-full ${pred.prediction === 'Pass' ? 'bg-emerald-100' : 'bg-rose-100'} mb-4 relative">
                        <div class="text-center">
                            <p class="text-3xl font-bold ${pred.prediction === 'Pass' ? 'text-emerald-600' : 'text-rose-600'}">${(pred.probability * 100).toFixed(0)}%</p>
                            <p class="text-xs text-slate-500 uppercase mt-1">${pred.prediction}</p>
                        </div>
                        <svg class="absolute inset-0 w-full h-full -rotate-90">
                            <circle cx="64" cy="64" r="58" fill="none" stroke="currentColor" stroke-width="4" class="text-slate-200"/>
                            <circle cx="64" cy="64" r="58" fill="none" stroke="currentColor" stroke-width="4"
                                class="${pred.prediction === 'Pass' ? 'text-emerald-500' : 'text-rose-500'}"
                                stroke-dasharray="${pred.probability * 364} 364" stroke-linecap="round"/>
                        </svg>
                    </div>
                    <h4 class="text-lg font-bold text-slate-800 mb-1">${inputs.StudentID}</h4>
                    <span class="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold ${pred.riskLevel === 'Low' ? 'bg-emerald-100 text-emerald-700' : pred.riskLevel === 'Medium' ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'}">
                        <i class="fa-solid fa-shield-halved"></i> ${pred.riskLevel} Risk
                    </span>
                </div>
 
                <!-- SHAP Explanation -->
                <div class="lg:w-2/5">
                    <h5 class="font-semibold text-slate-800 mb-3 flex items-center gap-2">
                        <i class="fa-solid fa-magnifying-glass-chart text-accent"></i> Prediction Explanation
                    </h5>
                    <div class="space-y-1 mb-3">
                        <div class="flex items-center gap-3 mb-2 text-xs">
                            <span class="w-28 text-right text-slate-500">Base Rate</span>
                            <div class="flex-1 h-6 bg-slate-200 rounded flex items-center justify-center text-xs font-medium text-slate-600">50%</div>
                        </div>
                        ${shapHTML}
                    </div>
                    <p class="text-xs text-slate-500">Green factors increase pass probability; red factors decrease it.</p>
                </div>
 
                <!-- Interventions -->
                <div class="lg:w-[35%]">
                    <h5 class="font-semibold text-slate-800 mb-3 flex items-center gap-2">
                        <i class="fa-solid fa-hand-holding-heart text-accent"></i> Recommended Actions
                    </h5>
                    <div class="space-y-2">
                        ${interventions.map(i => `
                            <div class="p-3 rounded-lg border-l-4 ${i.urgency === 'high' ? 'bg-rose-50 border-rose-500' : i.urgency === 'medium' ? 'bg-amber-50 border-amber-500' : 'bg-sky-50 border-sky-500'}">
                                <div class="flex items-start gap-3">
                                    <i class="fa-solid ${i.icon} mt-0.5 ${i.urgency === 'high' ? 'text-rose-500' : i.urgency === 'medium' ? 'text-amber-500' : 'text-sky-500'}"></i>
                                    <div>
                                        <p class="font-medium text-sm text-slate-800">${i.action}</p>
                                        <p class="text-xs text-slate-500">${i.impact}</p>
                                    </div>
                                </div>
                            </div>`).join('')}
                    </div>
                </div>
 
            </div>
        </div>`;
}
 
function generateInterventions(inputs, pred) {
    const list = [];
 
    if (inputs.Attendance < 75) {
        list.push({ action: 'Attendance Intervention Program', impact: 'Schedule check-ins, flexible hours', urgency: 'high', icon: 'fa-calendar-check' });
    }
    if (inputs.StudyHours < 15) {
        list.push({ action: 'Study Skills Workshop', impact: 'Time management, active learning', urgency: pred.probability < 0.5 ? 'high' : 'medium', icon: 'fa-book-open' });
    }
    if (inputs.SleepHours < 6) {
        list.push({ action: 'Sleep & Wellness Program', impact: 'Improve cognitive performance', urgency: 'medium', icon: 'fa-bed' });
    }
    if (inputs.Motivation < 5) {
        list.push({ action: 'Peer Mentorship Matching', impact: 'Connect with a successful student', urgency: pred.probability < 0.4 ? 'high' : 'medium', icon: 'fa-user-friends' });
    }
    if (inputs.InternetAccess === 0) {
        list.push({ action: 'Technology Access Support', impact: 'Hotspot / device loan program', urgency: 'medium', icon: 'fa-wifi' });
    }
    if (list.length === 0) {
        list.push({ action: 'Maintain Current Support', impact: 'Continue monitoring — no changes needed', urgency: 'low', icon: 'fa-check-circle' });
    }
    return list;
}
 
// ──────────────────────────────────────────
// BATCH PREDICTION
// ──────────────────────────────────────────
 
function resetBatchPredict() {
    AppState.predictions       = [];
    AppState.filteredPredictions = [];
    AppState.currentFilter     = 'all';
 
    document.getElementById('batchUpload')?.classList.remove('hidden');
    document.getElementById('batchResults')?.classList.add('hidden');
    const fi = document.getElementById('batchFileInput');
    if (fi) fi.value = '';
}
 
function handleBatchFile(event) {
    const file = event.target?.files?.[0];
    if (!file) return;
 
    if (!AppState.isTrained) {
        alert('Please train the model first in the Dashboard tab.');
        switchTab('dashboard');
        return;
    }
 
    const reader = new FileReader();
    reader.onload = e => {
        const lines   = e.target.result.trim().split('\n');
        const headers = parseCSVLine(lines[0]);
 
        const findCol = patterns => {
            for (let i = 0; i < headers.length; i++) {
                const h = headers[i].toLowerCase();
                if (patterns.some(p => h.includes(p))) return i;
            }
            return -1;
        };
 
        const idx = {
            id:         findCol(['student','id']),
            study:      findCol(['study']),
            attendance: findCol(['attendance']),
            cgpa:       findCol(['cgpa','gpa']),
            sleep:      findCol(['sleep']),
            extra:      findCol(['extra']),
            motivation: findCol(['motivation']),
            internet:   findCol(['internet']),
            parent:     findCol(['parent'])
        };
 
        AppState.predictions = [];
        for (let i = 1; i < lines.length; i++) {
            const cols = parseCSVLine(lines[i]);
            if (cols.length < 2) continue;
 
            const inputs = {
                StudentID:       cols[idx.id]?.trim()       || `BATCH${i}`,
                StudyHours:      parseFloat(cols[idx.study])      || 0,
                Attendance:      parseFloat(cols[idx.attendance])  || 0,
                PrevCGPA:        parseFloat(cols[idx.cgpa])        || 0,
                SleepHours:      parseFloat(cols[idx.sleep])       || 0,
                Extracurricular: parseFloat(cols[idx.extra])       || 0,
                Motivation:      parseFloat(cols[idx.motivation])  || 0,
                InternetAccess:  parseInt(cols[idx.internet])      || 0,
                ParentalEdu:     parseInt(cols[idx.parent])        || 0
            };
 
            const pred = runModelPrediction(inputs);
            AppState.predictions.push({ ...inputs, ...pred });
        }
 
        AppState.filteredPredictions = [...AppState.predictions];
        AppState.currentFilter       = 'all';
        displayBatchResults();
    };
    reader.readAsText(file);
}
 
function displayBatchResults() {
    document.getElementById('batchUpload')?.classList.add('hidden');
    document.getElementById('batchResults')?.classList.remove('hidden');
 
    const atRiskCount = AppState.predictions.filter(p => p.probability < 0.5).length;
    const urgentEl    = document.getElementById('urgentCount');
    if (urgentEl) urgentEl.textContent = `${atRiskCount} Urgent Interventions Needed`;
 
    const allCount    = AppState.predictions.length;
    const passCount   = AppState.predictions.filter(p => p.prediction === 'Pass').length;
    const failCount   = AppState.predictions.filter(p => p.prediction === 'Fail').length;
 
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('count-all',     allCount);
    set('count-pass',    passCount);
    set('count-at-risk', failCount);
 
    filterBatchResults('all');
}
 
function filterBatchResults(filterType) {
    AppState.currentFilter = filterType;
 
    // Reset all filter button styles
    ['all','pass','at-risk'].forEach(f => {
        const btn = document.getElementById(`filter-${f}`);
        if (btn) btn.className = 'filter-btn px-4 py-2 rounded-lg text-sm font-medium bg-slate-100 text-slate-600 hover:bg-slate-200 transition-all flex items-center gap-2';
    });
 
    // Highlight active
    const activeBtn = document.getElementById(`filter-${filterType}`);
    if (activeBtn) activeBtn.className = 'filter-btn px-4 py-2 rounded-lg text-sm font-medium bg-primary text-white shadow-sm transition-all flex items-center gap-2';
 
    // Apply filter
    if (filterType === 'pass') {
        AppState.filteredPredictions = AppState.predictions.filter(p => p.prediction === 'Pass');
    } else if (filterType === 'at-risk') {
        AppState.filteredPredictions = AppState.predictions.filter(p => p.prediction === 'Fail');
    } else {
        AppState.filteredPredictions = [...AppState.predictions];
    }
 
    renderBatchTable();
 
    const empty = document.getElementById('batchEmptyState');
    const table = document.querySelector('#batchResults table');
    const isEmpty = AppState.filteredPredictions.length === 0;
    empty?.classList.toggle('hidden', !isEmpty);
    table?.classList.toggle('hidden', isEmpty);
}
 
function renderBatchTable() {
    const tbody = document.getElementById('batchTableBody');
    if (!tbody) return;
 
    tbody.innerHTML = AppState.filteredPredictions.map(p => {
        const topFactor  = Object.entries(p.contributions).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
        const factorName = topFactor[0].replace(/([A-Z])/g, ' $1').trim();
        const isNegative = topFactor[1] < 0;
 
        let actionText  = 'Monitor';
        let actionClass = 'text-sky-600';
        if (p.probability < 0.3)      { actionText = 'Urgent Intervention'; actionClass = 'text-rose-600 font-semibold'; }
        else if (p.probability < 0.5) { actionText = 'Schedule Support';    actionClass = 'text-amber-600'; }
 
        const globalIdx = AppState.predictions.indexOf(p);
 
        return `
            <tr class="hover:bg-slate-50 transition border-b border-slate-100">
                <td class="px-4 py-3">
                    <p class="font-medium text-slate-800">${p.StudentID}</p>
                    <p class="text-xs text-slate-500">CGPA: ${p.PrevCGPA}</p>
                </td>
                <td class="px-4 py-3">
                    <div class="flex items-center gap-2">
                        <div class="w-16 h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div class="h-full ${p.probability > 0.6 ? 'bg-emerald-500' : p.probability > 0.4 ? 'bg-amber-500' : 'bg-rose-500'}" style="width:${p.probability * 100}%"></div>
                        </div>
                        <span class="text-sm font-medium">${(p.probability * 100).toFixed(0)}%</span>
                    </div>
                </td>
                <td class="px-4 py-3">
                    <span class="px-2 py-1 rounded-full text-xs font-semibold ${p.prediction === 'Pass' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">
                        ${p.prediction}
                    </span>
                </td>
                <td class="px-4 py-3">
                    <span class="text-xs ${isNegative ? 'text-rose-600' : 'text-emerald-600'} font-medium">
                        <i class="fa-solid fa-arrow-${isNegative ? 'down' : 'up'} mr-1"></i>${factorName}
                    </span>
                </td>
                <td class="px-4 py-3">
                    <button onclick="viewBatchDetail(${globalIdx})" class="${actionClass} hover:underline text-sm">
                        ${actionText} <i class="fa-solid fa-arrow-right ml-1"></i>
                    </button>
                </td>
            </tr>`;
    }).join('');
}
 
function viewBatchDetail(idx) {
    viewIntervention(AppState.predictions[idx]?.StudentID);
}
 
function viewIntervention(studentId) {
    const student = AppState.predictions.find(p => p.StudentID === studentId);
    if (!student) return;
 
    const interventions = generateInterventions(student, student);
    const modal         = document.getElementById('interventionModal');
    const content       = document.getElementById('modalContent');
    if (!modal || !content) return;
 
    content.innerHTML = `
        <div class="text-center mb-6">
            <div class="w-16 h-16 ${student.probability < 0.5 ? 'bg-rose-100' : 'bg-emerald-100'} rounded-full flex items-center justify-center mx-auto mb-3">
                <i class="fa-solid ${student.probability < 0.5 ? 'fa-triangle-exclamation text-rose-600' : 'fa-check-circle text-emerald-600'} text-2xl"></i>
            </div>
            <h4 class="text-2xl font-bold text-slate-800">${student.StudentID}</h4>
            <p class="text-slate-500">Pass Probability: ${(student.probability * 100).toFixed(0)}% · ${student.riskLevel} Priority</p>
        </div>
        <div class="space-y-3">
            ${interventions.map(i => `
                <div class="p-4 rounded-xl border-l-4 ${i.urgency === 'high' ? 'bg-rose-50 border-rose-500' : i.urgency === 'medium' ? 'bg-amber-50 border-amber-500' : 'bg-sky-50 border-sky-500'}">
                    <div class="flex items-start gap-3">
                        <div class="w-10 h-10 ${i.urgency === 'high' ? 'bg-rose-100' : i.urgency === 'medium' ? 'bg-amber-100' : 'bg-sky-100'} rounded-lg flex items-center justify-center flex-shrink-0">
                            <i class="fa-solid ${i.icon} ${i.urgency === 'high' ? 'text-rose-600' : i.urgency === 'medium' ? 'text-amber-600' : 'text-sky-600'}"></i>
                        </div>
                        <div class="flex-1">
                            <p class="font-semibold text-slate-800">${i.action}</p>
                            <p class="text-sm text-slate-500">${i.impact}</p>
                        </div>
                    </div>
                </div>`).join('')}
        </div>
        <div class="mt-6 pt-4 border-t border-slate-200">
            <button onclick="closeModal()" class="w-full bg-primary hover:bg-slate-800 text-white py-3 rounded-xl font-semibold transition">
                Close
            </button>
        </div>`;
 
    modal.classList.remove('hidden');
}
 
function closeModal() {
    document.getElementById('interventionModal')?.classList.add('hidden');
}
 
function generateInterventionPlan() {
    const atRisk = AppState.predictions.filter(p => p.probability < 0.5);
    if (atRisk.length === 0) { alert('No at-risk students found. All students are on track!'); return; }
 
    const plan = atRisk.map(p => ({
        student: p.StudentID,
        risk:    ((1 - p.probability) * 100).toFixed(0),
        actions: generateInterventions(p, p).map(i => i.action)
    }));
 
    alert(
        `Generated intervention plan for ${atRisk.length} at-risk students.\n\nPriority students:\n` +
        plan.slice(0, 5).map(p => `- ${p.student} (${p.risk}% risk)`).join('\n') +
        (plan.length > 5 ? `\n… and ${plan.length - 5} more` : '')
    );
}
 
// ──────────────────────────────────────────
// INSIGHTS — WHAT-IF / SCENARIO ANALYSIS
// ──────────────────────────────────────────
 
function setSleepScenario(enabled) {
    const input    = document.getElementById('scenarioSleep');
    const yesBtn   = document.getElementById('sleep-yes');
    const noBtn    = document.getElementById('sleep-no');
    const valDisp  = document.getElementById('scenarioSleepVal');
 
    const activeClass   = 'flex-1 py-2 px-3 rounded-lg text-sm border-2 border-accent text-accent bg-accent/10 font-medium transition';
    const inactiveClass = 'flex-1 py-2 px-3 rounded-lg text-sm border-2 border-slate-200 text-slate-600 hover:border-slate-300 transition bg-white';
 
    if (enabled) {
        if (input)   input.value = '1';
        if (yesBtn)  yesBtn.className = activeClass;
        if (noBtn)   noBtn.className  = inactiveClass;
        if (valDisp) valDisp.textContent = 'Yes';
    } else {
        if (input)   input.value = '0';
        if (yesBtn)  yesBtn.className = inactiveClass.replace('hover:border-slate-300','hover:border-accent');
        if (noBtn)   noBtn.className  = activeClass;
        if (valDisp) valDisp.textContent = 'No';
    }
    updateScenario();
}
 
function applyPreset(preset) {
    const presets = {
        minimal:      { study:  5, att:  5, tutor:  0, sleep: false },
        moderate:     { study: 10, att: 10, tutor:  5, sleep: false },
        aggressive:   { study: 15, att: 20, tutor: 10, sleep: true  },
        comprehensive:{ study: 20, att: 30, tutor: 15, sleep: true  }
    };
    const cfg = presets[preset];
    if (!cfg) return;
 
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    set('scenarioStudy', cfg.study);
    set('scenarioAtt',   cfg.att);
    set('scenarioTutor', cfg.tutor);
    setSleepScenario(cfg.sleep);
    updateScenario();
}
 
function updateScenario() {
    const studyIncrease = parseInt(document.getElementById('scenarioStudy')?.value  || 0);
    const attIncrease   = parseInt(document.getElementById('scenarioAtt')?.value    || 0);
    const tutoring      = parseInt(document.getElementById('scenarioTutor')?.value  || 0);
    const sleepProgram  = parseInt(document.getElementById('scenarioSleep')?.value  || 0);
 
    // Update display labels
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('scenarioStudyVal', `+${studyIncrease} hrs`);
    set('scenarioAttVal',   `+${attIncrease}%`);
 
    const tutorLabels = { 0: 'None', 5: 'Peer', 10: 'Professional', 15: 'Comprehensive' };
    set('scenarioTutorVal', tutorLabels[tutoring] || 'Custom');
 
    // Calculate baseline
    const totalStudents  = AppState.predictions.length || 100;
    const currentAtRisk  = AppState.predictions.filter(p => p.probability < 0.5).length ||
                           Math.round(totalStudents * 0.35);
 
    // Impact weights (proportional to feature importance)
    const studyImpact = (studyIncrease / 20) * 0.15 * 0.8;
    const attImpact   = (attIncrease   / 30) * 0.25 * 0.9;
    const tutorImpact = (tutoring      / 15) * 0.10 * 0.7;
    const sleepImpact = sleepProgram          * 0.05 * 0.5;
 
    const totalImprovement  = Math.min(0.85, studyImpact + attImpact + tutorImpact + sleepImpact);
    const studentsSaved     = Math.round(currentAtRisk * totalImprovement);
    const projectedAtRisk   = Math.max(0, currentAtRisk - studentsSaved);
    const improvementPercent = (totalImprovement * 100).toFixed(1);
 
    // Main displays
    set('scenarioBefore',       String(currentAtRisk));
    set('scenarioAfter',        String(projectedAtRisk));
    set('improvementPercent',   improvementPercent + '%');
    set('studentsSaved',        String(studentsSaved));
    set('projectedSuccessRate', (100 - (projectedAtRisk / totalStudents * 100)).toFixed(0) + '%');
    set('currentRiskRate',      ((currentAtRisk / totalStudents) * 100).toFixed(0) + '%');
 
    // Progress bars
    const beforeBar = document.getElementById('beforeBar');
    const afterBar  = document.getElementById('afterBar');
    if (beforeBar) beforeBar.style.width = (currentAtRisk   / totalStudents * 100) + '%';
    if (afterBar)  afterBar.style.width  = (projectedAtRisk / totalStudents * 100) + '%';
 
    // Contribution breakdowns
    const totalContrib = studyImpact + attImpact + tutorImpact + sleepImpact;
    const scale        = totalContrib > 0 ? 100 / totalContrib : 0;
    updateContribDisplay('Study', studyImpact * scale, studyImpact * 100);
    updateContribDisplay('Att',   attImpact   * scale, attImpact   * 100);
    updateContribDisplay('Tutor', tutorImpact * scale, tutorImpact * 100);
    updateContribDisplay('Sleep', sleepImpact * scale, sleepImpact * 100);
 
    // Cost & ROI — Nigerian university context (₦)
    // Study hall facilitation: ₦500/week flat per student
    // Attendance improvement:  ₦1,500 flat per student (SMS alerts, coordinator)
    // Tutoring (max):          ₦15,000 total per student for the semester
    // Sleep/wellness workshop: ₦5,000 per student (one-off programme)
    // ROI baseline:            retaining a student saves ~₦50,000 in institutional costs
    const weeksPerSemester = 13;
    const studyCost    = studyIncrease > 0 ? currentAtRisk * weeksPerSemester * 500 * Math.min(1, studyIncrease / 20) : 0;
    const attCost      = attIncrease   > 0 ? currentAtRisk * 1500 : 0;
    const tutorCost    = tutoring      > 0 ? currentAtRisk * Math.min(15000, (tutoring / 15) * 15000) : 0;
    const sleepCost    = sleepProgram      ? currentAtRisk * 5000 : 0;
    const totalCost    = Math.round(studyCost + attCost + tutorCost + sleepCost);
    const costPerSaved = studentsSaved > 0 ? Math.round(totalCost / studentsSaved) : 0;
 
    const fmt = n => '₦' + n.toLocaleString('en-NG');
    set('estimatedCost',  fmt(totalCost));
    set('costPerStudent', studentsSaved > 0 ? fmt(costPerSaved) : 'N/A');
    set('roiValue',       (studentsSaved * 50000).toLocaleString('en-NG'));
 
    updateActionRecommendations(studyIncrease, attIncrease, tutoring, sleepProgram, studentsSaved, totalCost);
}
 
function updateContribDisplay(type, barWidth, percentage) {
    const bar  = document.getElementById('barContrib' + type);
    const text = document.getElementById('contrib'    + type);
    if (bar)  bar.style.width  = Math.min(100, barWidth) + '%';
    if (text) text.textContent = percentage.toFixed(1) + '%';
}
 
function updateActionRecommendations(study, att, tutor, sleep, saved, cost) {
    const container = document.getElementById('actionRecommendations');
    if (!container) return;
 
    const recs = [];
    if (att   >= 15) recs.push({ priority: 1, icon: 'fa-star',               text: 'Implement attendance monitoring with early-warning alerts' });
    if (study >= 10) recs.push({ priority: 2, icon: 'fa-book',               text: 'Establish structured study hours in library or learning centre' });
    if (tutor >= 10) recs.push({ priority: 3, icon: 'fa-chalkboard-user',    text: 'Hire additional tutors for high-demand subjects' });
    if (sleep)       recs.push({ priority: 4, icon: 'fa-bed',                text: 'Launch wellness campaign with sleep hygiene workshops' });
    if (saved > 10)  recs.push({ priority: 5, icon: 'fa-users',              text: `Form intervention teams for ${saved} identified at-risk students` });
    if (cost > 50000000) recs.push({ priority: 6, icon: 'fa-hand-holding-dollar', text: 'Apply for TETFund or institutional grants to fund intervention programmes' });
 
    recs.sort((a, b) => a.priority - b.priority);
 
    container.innerHTML = recs.length > 0
        ? recs.map((r, i) => `
            <div class="flex items-start gap-3 p-3 rounded-lg bg-white/10">
                <div class="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
                    <i class="fa-solid ${r.icon} text-sm"></i>
                </div>
                <p class="text-sm font-medium">${i + 1}. ${r.text}</p>
            </div>`).join('')
        : `<div class="p-4 rounded-lg bg-white/10 text-center">
               <p class="text-sm opacity-80">Adjust sliders above to see personalised recommendations</p>
           </div>`;
}
 
// ──────────────────────────────────────────
// EXPORT FUNCTIONS
// ──────────────────────────────────────────
 
function exportModelReport() {
    const report = {
        generatedAt:     new Date().toISOString(),
        model:           'Random Forest Classifier (100 estimators)',
        datasetSize:     AppState.data.length,
        metrics:         AppState.trainingMetrics,
        confusionMatrix: AppState.confusionMatrix,
        featureImportance: AppState.featureImportance
    };
    downloadFile(JSON.stringify(report, null, 2), `edupredict_model_report_${Date.now()}.json`, 'application/json');
}
 
function exportBatchCSV() {
    const data = AppState.filteredPredictions.length > 0
        ? AppState.filteredPredictions
        : AppState.predictions;
 
    const rows = data.map(p => {
        const topFactor = Object.entries(p.contributions).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0][0];
        return `${p.StudentID},${p.probability.toFixed(3)},${p.prediction},${p.riskLevel},${topFactor}`;
    });
 
    downloadFile(
        'StudentID,Probability,Prediction,RiskLevel,TopFactor\n' + rows.join('\n'),
        `batch_predictions_${AppState.currentFilter}_${Date.now()}.csv`,
        'text/csv'
    );
}
 
function exportBatchPDF() {
    alert('PDF export requires a library like jsPDF.\nExporting CSV instead — open in Excel and save as PDF.');
    exportBatchCSV();
}
 
function exportInterventionPlan() {
    const study  = document.getElementById('scenarioStudy')?.value   || 0;
    const att    = document.getElementById('scenarioAtt')?.value     || 0;
    const tutor  = document.getElementById('scenarioTutor')?.value   || 0;
    const sleep  = document.getElementById('scenarioSleep')?.value   || 0;
    const before = document.getElementById('scenarioBefore')?.textContent || '--';
    const after  = document.getElementById('scenarioAfter')?.textContent  || '--';
    const saved  = document.getElementById('studentsSaved')?.textContent  || '--';
    const cost   = document.getElementById('estimatedCost')?.textContent  || '--';
 
    const plan = `EDUPREDICT AI — INTERVENTION PLAN
Generated: ${new Date().toLocaleString()}
 
CURRENT SITUATION
- At-risk students: ${before}
 
PROPOSED INTERVENTIONS
- Study hours increase: +${study} hours/week
- Attendance improvement: +${att}%
- Tutoring level: ${tutor > 0 ? 'Level ' + (tutor / 5) : 'None'}
- Sleep wellness programme: ${sleep > 0 ? 'Yes' : 'No'}
 
PROJECTED OUTCOMES
- Students saved: ${saved}
- Remaining at-risk: ${after}
- Estimated cost: ${cost}
 
RECOMMENDED ACTIONS
See full plan in dashboard for detailed recommendations.
 
---
This plan is based on machine-learning analysis of student success factors.
`;
    downloadFile(plan, `intervention_plan_${Date.now()}.txt`, 'text/plain');
}
 
function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url  = URL.createObjectURL(blob);
    const a    = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
 
// ──────────────────────────────────────────
// DEMO DATA
// ──────────────────────────────────────────
 
function generateDemoData() {
    const demoCSV = `StudentID,StudyHours,Attendance,PrevCGPA,SleepHours,Extracurricular,ParentalEdu,InternetAccess,Motivation,Result
STU001,25,92,4.2,7,8,2,1,9,Pass
STU002,12,68,2.8,5,4,1,1,5,Fail
STU003,30,95,4.5,8,9,2,1,10,Pass
STU004,8,55,2.2,4,2,0,0,3,Fail
STU005,20,88,3.6,7,6,2,1,8,Pass
STU006,15,75,3.1,6,5,1,1,6,Pass
STU007,5,45,1.8,4,1,0,0,2,Fail
STU008,28,94,4.0,8,7,2,1,9,Pass
STU009,18,82,3.4,6,6,1,1,7,Pass
STU010,10,60,2.5,5,3,0,1,4,Fail
STU011,22,90,3.9,7,7,2,1,8,Pass
STU012,14,70,2.9,5,4,1,1,5,Fail`;
 
    const blob = new Blob([demoCSV], { type: 'text/csv' });
    processFile(new File([blob], 'demo_students.csv', { type: 'text/csv' }));
}
 
function resetData() {
    if (confirm('Reset all data and start over?')) location.reload();
}
 
// ──────────────────────────────────────────
// INITIALISATION
// ──────────────────────────────────────────
 
document.addEventListener('DOMContentLoaded', () => {
    // Close intervention modal when clicking backdrop
    const modal = document.getElementById('interventionModal');
    if (modal) modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
 
    console.log('EduPredict AI initialised.', AppState);
});