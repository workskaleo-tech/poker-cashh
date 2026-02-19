let sessions = JSON.parse(localStorage.getItem('pokerNL10')) || [];
const START_BR = 500.00; 
const GOAL_BR = 1000.00;
const BIG_BLIND = 0.10; 

// --- SYNTHÉTISEUR AUDIO POUR LE SON "POP" ---
// --- SYNTHÉTISEUR AUDIO POUR LE SON "POP" ---
let audioCtx;

// 1. Fonction pour débloquer l'audio au premier clic
function unlockAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

// 2. On écoute le tout premier clic sur la page pour activer le son
window.addEventListener('click', unlockAudio, { once: true });

function playPop() {
    // Si l'audio n'est pas encore débloqué, on annule pour éviter l'erreur
    if (!audioCtx) return; 
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    // Réglage du son : un 'Pop' rapide et doux
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.05);

    gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime); // Volume
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
}

function setTodayDate() {
    const inputDate = document.getElementById('input-date');
    if(inputDate) {
        const today = new Date();
        inputDate.value = today.toISOString().split('T')[0];
    }
}

function addSession() {
    const dateInput = document.getElementById('input-date');
    const handsInput = document.getElementById('input-hands');
    const gainInput = document.getElementById('input-gain');
    
    const hands = parseInt(handsInput.value);
    const gain = parseFloat(gainInput.value);
    const rawDate = dateInput.value;

    if (isNaN(hands) || isNaN(gain) || !rawDate) {
        alert("Merci de remplir tous les champs !");
        return;
    }

    const [year, month, day] = rawDate.split('-');
    const formattedDate = `${day}/${month}`;

    sessions.push({ 
        date: formattedDate, 
        fullDate: rawDate,
        hands, 
        gain 
    });

    const brDisplay = document.getElementById('total-br');
    if(brDisplay) {
        brDisplay.classList.add('profit-up');
        setTimeout(() => brDisplay.classList.remove('profit-up'), 500);
    }

    saveAndRefresh();
    handsInput.value = '';
    gainInput.value = '';
    setTodayDate();
}

function deleteSession(index) {
    if(confirm("Supprimer cette session ?")) {
        sessions.splice(index, 1);
        saveAndRefresh();
    }
}

function saveAndRefresh() {
    localStorage.setItem('pokerNL10', JSON.stringify(sessions));
    updateUI();
}

function updateUI() {
    let handsLabels = [0]; 
    let profitsNet = [0];  
    let totalHands = 0;
    let currentProfitNet = 0;
    let winningSessions = 0;
    
    const historyBody = document.getElementById('history-list');

    if(historyBody) {
        historyBody.innerHTML = sessions.map((s, index) => {
            totalHands += s.hands;
            currentProfitNet += s.gain;
            if (s.gain > 0) winningSessions++;
            
            handsLabels.push(totalHands);
            profitsNet.push(parseFloat(currentProfitNet.toFixed(2)));

            return `
                <tr>
                    <td style="color: #888;">${s.date}</td>
                    <td>${s.hands.toLocaleString()}</td>
                    <td style="color: ${s.gain >= 0 ? '#4ade80' : '#ff5555'}">${s.gain.toFixed(2)}€</td>
                    <td><button class="btn-delete" onclick="deleteSession(${index})">✕</button></td>
                </tr>
            `;
        }).join('');
    }

    let winrate = totalHands > 0 ? (currentProfitNet / BIG_BLIND) / (totalHands / 100) : 0;
    let successRate = sessions.length > 0 ? (winningSessions / sessions.length) * 100 : 0;
    
    let totalToGain = GOAL_BR - START_BR;
    let progression = (currentProfitNet / totalToGain) * 100;
    let safeProgression = Math.min(100, Math.max(0, progression));

    const brElem = document.getElementById('total-br');
    if(brElem) brElem.innerText = (START_BR + currentProfitNet).toFixed(2) + "€";
    
    const volumeElem = document.getElementById('total-volume');
    if (volumeElem) volumeElem.innerText = totalHands.toLocaleString();
    
    const winrateElem = document.getElementById('winrate');
    if(winrateElem) {
        winrateElem.innerText = (winrate >= 0 ? '+' : '') + winrate.toFixed(2) + " bb/100";
        winrateElem.style.color = winrate >= 0 ? '#4ade80' : '#ff5555';
    }

    const successElem = document.getElementById('success-rate');
    if(successElem) {
        successElem.innerText = successRate.toFixed(1) + "%";
        successElem.style.color = successRate >= 50 ? '#4ade80' : '#ffbb33';
    }

    const progTextElem = document.getElementById('br-progression-text');
    if (progTextElem) progTextElem.innerText = safeProgression.toFixed(1) + "%";
    
    const barFill = document.getElementById('progress-bar-fill');
    if(barFill) barFill.style.width = safeProgression + "%";

    renderChart(handsLabels, profitsNet);
}

function renderChart(labels, values) {
    const canvas = document.getElementById('myChart');
    if(!canvas) return;
    const ctx = canvas.getContext('2d');

    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(96, 165, 250, 0.6)'); 
    gradient.addColorStop(0.5, 'rgba(59, 130, 246, 0.2)'); 
    gradient.addColorStop(1, 'rgba(59, 130, 246, 0)');   

    if (window.pokerChart) window.pokerChart.destroy();

    // Variable pour mémoriser le dernier point survolé et ne pas répéter le son en boucle
    let lastHoveredIndex = null;

    window.pokerChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Profit Net',
                data: values,
                borderColor: '#60a5fa',
                borderWidth: 3,
                pointBackgroundColor: '#ffffff',
                pointBorderColor: '#3b82f6',
                pointBorderWidth: 2,
                pointRadius: 5,
                pointHoverRadius: 8,
                pointHoverBackgroundColor: '#3b82f6',
                pointHoverBorderColor: '#ffffff',
                pointHoverBorderWidth: 3,
                fill: 'start', 
                backgroundColor: gradient,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { 
                duration: 2500, 
                easing: 'easeOutElastic' 
            },
            // --- GESTION DU SURVOL POUR LE SON ---
            onHover: (event, activeElements) => {
                if (activeElements.length > 0) {
                    const currentIndex = activeElements[0].index;
                    if (currentIndex !== lastHoveredIndex) {
                        playPop(); // Joue le son
                        lastHoveredIndex = currentIndex;
                    }
                } else {
                    lastHoveredIndex = null; 
                }
            },
            scales: {
                y: { 
                    grid: { 
                        color: 'rgba(59, 130, 246, 0.1)', 
                        borderColor: 'rgba(59, 130, 246, 0.4)' 
                    },
                    ticks: { 
                        color: '#9ca3af', 
                        font: { family: "'Segoe UI', sans-serif", weight: '600' },
                        callback: (v) => v + '€' 
                    } 
                },
                x: { 
                    type: 'linear',
                    grid: { display: false },
                    min: labels[0], 
                    max: labels[labels.length - 1], 
                    ticks: { 
                        color: '#9ca3af', 
                        font: { family: "'Segoe UI', sans-serif", weight: '600' }, 
                        callback: (v) => v >= 1000 ? (v/1000) + 'k' : v 
                    } 
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(20, 20, 20, 0.95)',
                    titleColor: '#60a5fa',
                    bodyColor: '#ffffff',
                    borderColor: '#3b82f6',
                    borderWidth: 2,
                    padding: 10,
                    titleFont: { size: 10, weight: 'bold', family: "'Segoe UI', sans-serif" },
                    bodyFont: { size: 12, weight: '800', family: "'Segoe UI', sans-serif" },
                    displayColors: false,
                    callbacks: {
                        label: function(context) {
                             return ' Gain : ' + context.parsed.y.toFixed(2) + '€';
                        }
                    }
                }
            }
        }
    });
}

const bgCanvas = document.getElementById('bg-canvas');
const bgCtx = bgCanvas.getContext('2d');
let stars = [];        // Tes points d'origine
let smoke = [];        // La nouvelle fumée
let mouse = { x: null, y: null };

function initBg() {
    bgCanvas.width = window.innerWidth; 
    bgCanvas.height = window.innerHeight;
    stars = [];
    // RÉTABLISSEMENT EXACT de tes 50 points d'origine
    for (let i = 0; i < 50; i++) {
        stars.push({ 
            x: Math.random() * bgCanvas.width, 
            y: Math.random() * bgCanvas.height, 
            sx: (Math.random() - 0.5) * 0.5, 
            sy: (Math.random() - 0.5) * 0.5 
        });
    }
}

window.addEventListener('mousemove', (e) => {
    mouse.x = e.x;
    mouse.y = e.y;
    // Génération de la fumée
    smoke.push({
        x: mouse.x,
        y: mouse.y,
        size: Math.random() * 10 + 5,
        opacity: 0.3, // Très léger
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 1) * 0.3
    });
});

function animateBg() {
    bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);

    // 1. DESSIN DES POINTS D'ORIGINE (Restaurés)
    bgCtx.fillStyle = "rgba(59, 130, 246, 0.3)"; // Ton bleu d'origine
    stars.forEach(p => {
        p.x += p.sx; p.y += p.sy;
        if(p.x < 0 || p.x > bgCanvas.width) p.sx *= -1; 
        if(p.y < 0 || p.y > bgCanvas.height) p.sy *= -1;
        bgCtx.beginPath(); 
        bgCtx.arc(p.x, p.y, 2, 0, Math.PI * 2); // Taille 2px comme avant
        bgCtx.fill();
    });

    // 2. DESSIN DE LA FUMÉE (Sans flou CSS)
    for (let i = 0; i < smoke.length; i++) {
        let s = smoke[i];
        s.x += s.vx;
        s.y += s.vy;
        s.opacity -= 0.005;
        s.size += 0.5;

        if (s.opacity <= 0) {
            smoke.splice(i, 1);
            i--;
        } else {
            // On simule le flou par un dégradé radial local
            let grad = bgCtx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size);
            grad.addColorStop(0, `rgba(59, 130, 246, ${s.opacity})`);
            grad.addColorStop(1, `rgba(59, 130, 246, 0)`);
            
            bgCtx.fillStyle = grad;
            bgCtx.beginPath();
            bgCtx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
            bgCtx.fill();
        }
    }
    requestAnimationFrame(animateBg);
}

window.addEventListener('resize', initBg);
initBg(); 
animateBg();

function exportData() {
    const dataStr = JSON.stringify(sessions);
    const blob = new Blob([dataStr], {type: "application/json"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'poker-stats-export.json';
    link.click();
}

function importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = ".json";
    input.onchange = e => {
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = event => {
            try {
                sessions = JSON.parse(event.target.result);
                saveAndRefresh();
            } catch (err) {
                alert("Fichier invalide !");
            }
        }
        reader.readAsText(file);
    }
    input.click();
}

function resetData() {
    if(confirm("Attention : cela va supprimer TOUTES vos sessions. Continuer ?")) {
        sessions = [];
        saveAndRefresh();
    }
}

setTodayDate();
updateUI();