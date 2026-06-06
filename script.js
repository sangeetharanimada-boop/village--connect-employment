// --- Global Application State Variables ---
let currentUser = null;
let dynamicOpenJobs = [];

/**
 * UI/UX State Sync Engine
 * Coordinates active class highlights to match visual styling
 */
function syncTabHighlight(dashboardType, activeSectionId) {
    // Select and clear active states across all current menu tabs
    const targetSelector = dashboardType === 'employer' ? '#employerDashboard .menu-item' : '#workerDashboard .menu-item';
    document.querySelectorAll(targetSelector).forEach(btn => btn.classList.remove('active'));
    
    // Inject active class to matching navigation handle
    const activeBtn = document.getElementById(`btn-${activeSectionId}`);
    if (activeBtn) activeBtn.classList.add('active');
}

/**
 * Employer Context - Controls Dashboard View Changes
 */
function showEmpSection(id) {
    document.querySelectorAll('.emp-sec').forEach(s => s.style.display = 'none');
    document.getElementById('sec-' + id).style.display = 'block';
    
    // Sync modern button accent highlight
    syncTabHighlight('employer', `sec-${id}`);

    // Lazy load core datasets depending on selected channel 
    if(id === 'view_apps') loadEmployerApps();
    if(id === 'assign') loadAssignList();
    if(id === 'complete') loadCompleteList();
    if(id === 'history') loadHistory();
}

/**
 * Worker Context - Controls Dashboard View Changes
 */
function showWorkSection(id) {
    document.querySelectorAll('.work-sec').forEach(s => s.style.display = 'none');
    document.getElementById('wsec-' + id).style.display = 'block';
    
    // Sync modern button accent highlight
    syncTabHighlight('worker', `wsec-${id}`);

    // Route active datasets dynamically
    if(id === 'open') loadJobs();
    if(id === 'search') prepareSearchSection();
    if(id === 'myjobs') loadWorkerTasks();
}

/**
 * Authentication Engine Handler (Login / Registration Routing)
 */
document.getElementById("authForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const isLogin = document.getElementById("registerFields").style.display === "none";
    const url = isLogin ? "http://127.0.0.1:5000/login" : "http://127.0.0.1:5000/register";
    
    const body = isLogin ? {
        user_id: document.getElementById("user_id_input").value,
        password: document.getElementById("password_input").value
    } : {
        name: document.getElementById("name").value,
        phone: document.getElementById("phone").value,
        village: document.getElementById("village").value,
        role: document.getElementById("role").value,
        password: document.getElementById("password_input").value
    };

    try {
        const res = await fetch(url, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(body)
        });
        const data = await res.json();
        if (data.success) {
            if (isLogin) {
                enterDashboard(data.user);
            } else { 
                alert("Account Created! Use this User ID to log in: " + data.user_id); 
                location.reload(); 
            }
        } else {
            alert("Invalid identity details provided.");
        }
    } catch (error) {
        console.error("Authentication server down:", error);
        alert("Failed to connect to authentication endpoints.");
    }
});

/**
 * Initializes Core User Dashboard UI States
 */
function enterDashboard(user) {
    currentUser = user;
    document.getElementById("authBox").style.display = "none";
    document.getElementById("dashboard").style.display = "flex";
    document.getElementById("navAuth").style.display = "none";
    document.getElementById("navProfile").style.display = "block";
    document.getElementById("welcomeMsg").innerHTML = `<i class="fa-solid fa-seedling text-green"></i> Namaste, ${user.name} (${user.role})`;

    if (user.role === "Employer") {
        document.getElementById("employerDashboard").style.display = "block";
        showEmpSection('post');
    } else {
        document.getElementById("workerDashboard").style.display = "block";
        showWorkSection('open');
        updateEarnings();
    }
}

/**
 * Employer: Post a New Job Requirement
 */
async function postNewJob() {
    const job = {
        title: document.getElementById("jobTitle").value,
        desc: document.getElementById("jobDesc").value,
        type: document.getElementById("jobType").value,
        req: document.getElementById("jobReq").value,
        wage: document.getElementById("jobWage").value,
        loc: document.getElementById("jobLoc").value,
        start: document.getElementById("jobStart").value,
        employer_id: currentUser.id
    };

    // Ensure fundamental inputs are passed prior to posting data
    if (!job.title || !job.wage || !job.loc) {
        alert("Please fill out Job Title, Wages, and Location details.");
        return;
    }

    const res = await fetch("http://127.0.0.1:5000/post_job", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(job)
    });
    const data = await res.json();
    alert("Job " + data.job_id + " Posted Successfully!");
    
    // Reset Form Input Layout Fields 
    document.getElementById("jobTitle").value = "";
    document.getElementById("jobDesc").value = "";
    document.getElementById("jobType").value = "";
    document.getElementById("jobReq").value = "";
    document.getElementById("jobWage").value = "";
    document.getElementById("jobLoc").value = "";
    document.getElementById("jobStart").value = "";
}

/**
 * Employer: Read Received Inbound Applications
 */
async function loadEmployerApps() {
    const res = await fetch(`http://127.0.0.1:5000/get_all_apps/${currentUser.id}`);
    const apps = await res.json();
    document.getElementById("employerAppList").innerHTML = apps.length ? apps.map(a => `
        <div class="glass item-card animate-fade">
            <strong><i class="fa-solid fa-wheat-awn text-green"></i> Job Title:</strong> ${a.job_title} <br>
            <strong><i class="fa-solid fa-id-card"></i> Applicant Name:</strong> ${a.worker_name} (ID: ${a.worker_id})
        </div>
    `).join("") : "<p style='font-style: italic; color: #666;'>No applications received yet.</p>";
}

/**
 * Employer: Load Application Candidates Waiting for Allocation Routing
 */
async function loadAssignList() {
    const res = await fetch(`http://127.0.0.1:5000/get_all_apps/${currentUser.id}`);
    const apps = await res.json();
    document.getElementById("assignList").innerHTML = apps.length ? apps.map(a => `
        <div class="glass item-card animate-fade">
            <b><i class="fa-solid fa-user-tag text-green"></i> ${a.worker_name}</b> applied for <i>${a.job_title}</i><br><br>
            <button onclick="assign('${a.job_id}','${a.worker_id}')" class="submit-btn" style="margin-top: 0; padding: 10px 18px; font-size: 0.9rem; width: auto; display: inline-flex;">
                <i class="fa-solid fa-user-check"></i> Assign Worker
            </button>
        </div>
    `).join("") : "<p style='font-style: italic; color: #666;'>No applications available for assignment routing.</p>";
}

/**
 * Employer: Action Routing Trigger to Assign Selected Worker
 */
async function assign(jid, wid) {
    await fetch("http://127.0.0.1:5000/assign_job", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({job_id: jid, worker_id: wid})
    });
    alert("Status synchronized to: Assigned & Work In Progress");
    loadAssignList();
}

/**
 * Employer: Fetch In-Progress Tasks Waiting for Verified Completion Closures
 */
async function loadCompleteList() {
    const res = await fetch(`http://127.0.0.1:5000/employer_jobs/${currentUser.id}`);
    const jobs = await res.json();
    const assignedJobs = jobs.filter(j => j.status === 'Assigned');
    
    document.getElementById("completeJobList").innerHTML = assignedJobs.length ? assignedJobs.map(j => `
        <div class="glass item-card animate-fade">
            <b><i class="fa-solid fa-map-pin text-green"></i> ${j.title}</b> (Location: ${j.loc})<br><br>
            <button onclick="markDone('${j.id}')" class="submit-btn" style="margin-top: 0; background: #e65100; padding: 10px 18px; font-size: 0.9rem; width: auto; display: inline-flex;">
                <i class="fa-solid fa-circle-check"></i> Mark as Completed
            </button>
        </div>
    `).join("") : "<p style='font-style: italic; color: #666;'>No active or assigned jobs awaiting completion.</p>";
}

/**
 * Employer: Close Completed Project State
 */
async function markDone(jid) {
    await fetch("http://127.0.0.1:5000/complete_job", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({job_id: jid})
    });
    alert("Job verified and marked as Completed.");
    loadCompleteList();
}

/**
 * Employer: Load Performance Metrics History Summary Report
 */
async function loadHistory() {
    const res = await fetch(`http://127.0.0.1:5000/history/${currentUser.id}`);
    const data = await res.json();
    document.getElementById("historyReport").innerHTML = `
        <div style="font-weight: bold; margin-bottom: 8px;"><i class="fa-solid fa-square-poll-vertical"></i> ===== Summary Metrics Report =====</div>
        Total Projects Posted   : ${data.posted}<br>
        Completed Projects      : ${data.completed}
    `;
}

// --- Worker Modules ---

/**
 * Worker: Fetch Global Live Unassigned Jobs
 */
async function loadJobs() {
    const res = await fetch("http://127.0.0.1:5000/get_jobs");
    const jobs = await res.json();
    dynamicOpenJobs = jobs.filter(j => j.status === 'Open');
    document.getElementById("jobList").innerHTML = dynamicOpenJobs.length ? dynamicOpenJobs.map(j => `
        <div class="glass item-card animate-fade">
            <b>${j.title}</b> <span style="float: right; color: #2e7d32; font-weight: 700;">₹${j.wage}/Day</span><br>
            <span style="font-size: 0.9rem; color: #555;">Type: ${j.type} | Needed: ${j.req} Workers</span><br>
            <span style="font-size: 0.9rem; color: #555;"><i class="fa-solid fa-location-dot"></i> Area: ${j.loc}</span><br><br>
            <button onclick="apply('${j.id}','${j.title}')" class="submit-btn" style="margin-top:0; padding: 8px 16px; font-size: 0.9rem; width: auto; display: inline-flex;">
                <i class="fa-solid fa-paper-plane"></i> Apply for Work
            </button>
        </div>
    `).join("") : "<p style='font-style: italic; color: #666;'>No new openings available today.</p>";
}

/**
 * Worker: Setup Search Module Baseline View State
 */
async function prepareSearchSection() {
    document.getElementById("jobSearchInput").value = "";
    await loadJobs(); 
    filterJobs();     
}

/**
 * Worker: Real-time Live Substring Input Keyword Filter
 */
function filterJobs() {
    const query = document.getElementById("jobSearchInput").value.trim().toLowerCase();
    const resultsContainer = document.getElementById("searchResultsList");
    
    const filtered = dynamicOpenJobs.filter(j => 
        j.title.toLowerCase().includes(query) || 
        j.loc.toLowerCase().includes(query) ||
        j.type.toLowerCase().includes(query)
    );

    resultsContainer.innerHTML = filtered.length ? filtered.map(j => `
        <div class="glass item-card animate-fade">
            <b>${j.title}</b> <span style="float: right; color: #2e7d32; font-weight: 700;">₹${j.wage}/Day</span><br>
            <span style="font-size: 0.9rem; color: #555;">Type: ${j.type} | Area: ${j.loc}</span><br><br>
            <button onclick="apply('${j.id}','${j.title}')" class="submit-btn" style="margin-top:0; padding: 8px 16px; font-size: 0.9rem; width: auto; display: inline-flex;">
                <i class="fa-solid fa-paper-plane"></i> Apply
            </button>
        </div>
    `).join("") : "<p style='grid-column: 1/-1; font-style: italic; color: #666;'>No jobs match your search criteria.</p>";
}

/**
 * Worker: Post Custom Work Application Log entry
 */
async function apply(jid, title) {
    await fetch("http://127.0.0.1:5000/apply", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({job_id: jid, job_title: title, worker_id: currentUser.id, worker_name: currentUser.name})
    });
    alert("Application successfully logged for: " + title);
}

/**
 * Worker: Fetch Active Status Pipelines Linked to Account
 */
async function loadWorkerTasks() {
    const res = await fetch(`http://127.0.0.1:5000/worker_jobs/${currentUser.id}`);
    const jobs = await res.json();
    document.getElementById("myTasks").innerHTML = jobs.length ? jobs.map(j => `
        <div class="glass item-card animate-fade">
            <b>${j.title}</b><br>
            <span style="font-size: 0.9rem; color: #555;">Wages: ₹${j.wage}/Day | Area: ${j.loc}</span><br><br>
            Status Pipeline: ${j.status === 'Assigned' ? '<span class="assigned-badge"><i class="fa-solid fa-spinner-third fa-spin"></i> Assigned & In Progress</span>' : '<span class="completed-badge"><i class="fa-solid fa-badge-check"></i> Completed</span>'}
        </div>
    `).join("") : "<p style='font-style: italic; color: #666;'>No assigned tasks linked to your account yet.</p>";
    
    updateEarnings();
}

/**
 * Worker: Render Complete Verified Wallet Remittance Accounts Breakdowns
 */
async function updateEarnings() {
    const res = await fetch(`http://127.0.0.1:5000/earnings_breakdown/${currentUser.id}`);
    const data = await res.json();
    
    const breakdownList = document.getElementById("individualJobEarningsList");
    if (data.breakdown && data.breakdown.length > 0) {
        breakdownList.innerHTML = data.breakdown.map(item => `
            <div class="earning-line-item">
                <span>🌾 ${item.title}</span>
                <strong>₹${item.wage}</strong>
            </div>
        `).join("");
    } else {
        breakdownList.innerHTML = `<p style="font-size: 0.95rem; color: #555; font-style: italic;">No completed job payments recorded.</p>`;
    }

    document.getElementById("totalEarnings").innerText = "₹" + (data.total || 0);
}

// --- Display Toggle Form Auxiliaries ---
function showLogin() { 
    document.getElementById("registerFields").style.display = "none"; 
    document.getElementById("loginIDRow").style.display = "flex"; 
    document.getElementById("formTitle").innerHTML = `<i class="fa-solid fa-lock text-green"></i> Village Login`; 
}

function showRegister() { 
    document.getElementById("registerFields").style.display = "block"; 
    document.getElementById("loginIDRow").style.display = "none"; 
    document.getElementById("formTitle").innerHTML = `<i class="fa-solid fa-user-plus text-green"></i> Village Registration`; 
}