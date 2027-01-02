(() => {
  if (window.__IM_V24_COMP_CORE__) return;
  window.__IM_V24_COMP_CORE__ = true;

  const K = {
    rubric: "im_v24_comp_rubric",
    juryMode: "im_v24_jury_mode",
    qaIdx: "im_v24_qa_idx",
    contrib: "im_v24_doc_contrib",
    docs: "im_v24_doc_records",
    errors: "im_v24_doc_err_log",
    sync: "im_v24_doc_sync_cfg"
  };

  const CRITERIA = [
    { id: "innovation", label: "الابتكار والمعمار الهجين (25%)", weight: 25 },
    { id: "impact", label: "الأثر والتعدد اللغوي والثقافي (25%)", weight: 25 },
    { id: "execution", label: "التنفيذ والأوفلاين والأمان (25%)", weight: 25 },
    { id: "pitch", label: "العرض والتوثيق وتقرير PDF (25%)", weight: 25 }
  ];

  const QA_BANK = [
    {
      q: "ليه اعتمدت Offline-First + JSON قبل السيرفر؟",
      a: "لضمان استمرار العمل 100% وقت انقطاع النت أو ضعف الأجهزة أثناء التحكيم، مع جاهزية ربط Backend اختياري."
    },
    {
      q: "إزاي بتضمن إن تعليقات المختبرين مش بتبوّظ المشروع؟",
      a: "أي مساهمة تدخل كمراجعة أولية وتحتاج اعتماد يدوي قبل الظهور أو التصدير في حزمة التسليم."
    },
    {
      q: "إيه أخطر نقطة لسه محتاجة تطوير؟",
      a: "توسيع اختبارات الأجهزة الحقيقية وتفعيل Endpoint سحابي حقيقي للمزامنة المستمرة بعد المسابقة."
    }
  ];

  const read = (k, f) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v ?? f; } catch { return f; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));

  function hideVideosIfPresent() {
    document.querySelectorAll("#dVidTitle, #dVidUrl, #dAddVid, #dVidList").forEach(el => {
      const card = el.closest(".card");
      if (card) card.style.display = "none";
    });
  }

  function applyJuryMode(active) {
    write(K.juryMode, Boolean(active));
    document.querySelectorAll("#sec-v24-doc .card").forEach(card => {
      const keep = card.id === "imCompCoreCard" || card.id === "dJuryCard";
      card.style.display = active && !keep ? "none" : "";
    });
    const btn = document.getElementById("imJuryToggle");
    if (btn) btn.textContent = active ? "↩ الخروج من وضع التحكيم" : "🎯 وضع التحكيم (Jury Mode)";
  }

  async function pullPublicApproved() {
    const cfg = read(K.sync, {});
    if (!cfg.url || !navigator.onLine) return;
    try {
      const res = await fetch(cfg.url, { headers: cfg.key ? { "X-Review-Key": cfg.key } : {} });
      if (!res.ok) return;
      const data = await res.json();
      const remoteApproved = Array.isArray(data.approved) ? data.approved : [];
      if (!remoteApproved.length) return;

      const local = read(K.contrib, []);
      const seen = new Set(local.map(x => `${x.author || ""}|${x.text || ""}`));
      const merged = [...local];
      remoteApproved.forEach(item => {
        const key = `${item.author || ""}|${item.text || ""}`;
        if (!seen.has(key)) {
          seen.add(key);
          merged.unshift({ ...item, approved: true });
        }
      });
      write(K.contrib, merged.slice(0, 100));
    } catch {}
  }

  function mountCoreCard() {
    const grid = document.querySelector("#sec-v24-doc .grid");
    if (!grid || document.getElementById("imCompCoreCard")) return;

    const card = document.createElement("article");
    card.id = "imCompCoreCard";
    card.className = "card";
    card.innerHTML = `
      <h3>🏅 جاهزية المسابقات + العرض + الخصوصية</h3>
      <div class="row" style="flex-wrap:wrap;gap:6px;">
        <button id="imJuryToggle" class="primary" type="button">🎯 وضع التحكيم (Jury Mode)</button>
        <button id="imExportPack" type="button">📦 حزمة التسليم (JSON)</button>
        <button id="imStartTimer" type="button">⏱ مؤقت 90ث</button>
        <span id="imTimerLabel" class="tag ok">01:30</span>
      </div>
      <div id="imRubricBox" class="callout" style="margin-top:8px;"></div>
      <div id="imRubricChecks" style="display:grid;gap:4px;margin:6px 0;">
        ${CRITERIA.map(c => `<label><input type="checkbox" data-rub="${c.id}" /> ${esc(c.label)}</label>`).join("")}
      </div>
      <div class="callout" style="margin-top:8px;">
        <strong>🔒 الخصوصية وحقوق النشر:</strong> البيانات تبقى محلياً افتراضياً، والتعليقات تمر باعتمادك قبل النشر أو التصدير.
      </div>
      <div id="imQaBox" class="callout" style="margin-top:8px;"></div>
      <button id="imNextQa" type="button">السؤال المتوقع التالي</button>
    `;
    grid.prepend(card);

    const savedRub = read(K.rubric, {});
    const renderRubric = () => {
      const cur = read(K.rubric, {});
      const total = CRITERIA.reduce((s, c) => s + (cur[c.id] ? c.weight : 0), 0);
      const missing = CRITERIA.filter(c => !cur[c.id]).map(c => c.label.split(" (")[0]);
      const box = document.getElementById("imRubricBox");
      if (box) {
        box.textContent = missing.length
          ? `تغطية معايير المسابقة: ${total}% — ركّز على: ${missing.join("، ")}`
          : `تغطية معايير المسابقة: 100% ✅ جاهز للتسليم`;
      }
    };

    card.querySelectorAll("[data-rub]").forEach(cb => {
      cb.checked = Boolean(savedRub[cb.dataset.rub]);
      cb.addEventListener("change", () => {
        const cur = read(K.rubric, {});
        cur[cb.dataset.rub] = cb.checked;
        write(K.rubric, cur);
        renderRubric();
      });
    });
    renderRubric();

    let qaIdx = Number(read(K.qaIdx, 0)) || 0;
    const renderQa = () => {
      const item = QA_BANK[qaIdx % QA_BANK.length];
      const box = document.getElementById("imQaBox");
      if (box) box.innerHTML = `<strong>س:</strong> ${esc(item.q)}<br/><strong>ج:</strong> ${esc(item.a)}`;
    };
    renderQa();

    document.getElementById("imNextQa")?.addEventListener("click", () => {
      qaIdx = (qaIdx + 1) % QA_BANK.length;
      write(K.qaIdx, qaIdx);
      renderQa();
    });

    document.getElementById("imJuryToggle")?.addEventListener("click", () => {
      applyJuryMode(!read(K.juryMode, false));
    });

    document.getElementById("imExportPack")?.addEventListener("click", () => {
      const pack = {
        project: "ImpactMirror Nexus v2.4",
        exportedAt: new Date().toISOString(),
        rubric: read(K.rubric, {}),
        docs: read(K.docs, {}),
        approvedContributions: read(K.contrib, []).filter(x => x.approved),
        errorsCount: read(K.errors, []).length
      };
      const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "impactmirror-submission-pack.json";
      a.click();
    });

    let timerId = null;
    document.getElementById("imStartTimer")?.addEventListener("click", () => {
      clearInterval(timerId);
      let left = 90;
      const lbl = document.getElementById("imTimerLabel");
      const tick = () => {
        const m = String(Math.floor(left / 60)).padStart(2, "0");
        const s = String(left % 60).padStart(2, "0");
        if (lbl) lbl.textContent = `${m}:${s}`;
        if (left <= 0) { clearInterval(timerId); return; }
        left -= 1;
      };
      tick();
      timerId = setInterval(tick, 1000);
    });

    applyJuryMode(read(K.juryMode, false));
  }

  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(async () => {
      hideVideosIfPresent();
      await pullPublicApproved();
      mountCoreCard();
    }, 380);
  });
})();
