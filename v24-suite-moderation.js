(() => {
  if (window.__IM_V24_MODERATION__) return;
  window.__IM_V24_MODERATION__ = true;

  const K_CONTRIB = "im_v24_doc_contrib";
  const K_ADMIN = "im_v24_admin_unlocked";
  const ADMIN_PASS_HASH = "IM2027-Admin#94K";

  let lastDeleted = null;
  const UNDO_MS = 5000;

  const read = (k, f) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v ?? f; } catch { return f; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const isAdmin = () => sessionStorage.getItem(K_ADMIN) === "1";

  function notify(msg) {
    try {
      let el = document.getElementById("imToast");
      if (!el) {
        el = document.createElement("div");
        el.id = "imToast";
        el.style.cssText = "position:fixed;bottom:18px;left:18px;z-index:9999;background:#0f172a;color:#fff;padding:10px 14px;border-radius:10px;border:1px solid #38bdf8;font-size:13px;";
        document.body.appendChild(el);
      }
      el.textContent = msg;
      el.style.opacity = "1";
      clearTimeout(el._t);
      el._t = setTimeout(() => { el.style.opacity = "0"; }, 2200);
    } catch {}
  }

  function refreshStarsSummary() {
    const summary = document.getElementById("dRatingSummary");
    if (!summary) return;
    const arr = read(K_CONTRIB, []);
    const rated = arr.filter(x => Number(x.stars) >= 1 && Number(x.stars) <= 5);
    const totalStars = rated.reduce((s, x) => s + Number(x.stars), 0);
    const avg = rated.length ? (totalStars / rated.length).toFixed(1) : "0.0";
    const approvedCount = arr.filter(x => x.approved).length;
    summary.textContent = `التقييم: ${avg} / 5 | إجمالي النجوم: ${totalStars} من ${rated.length} تعليق | المعتمد: ${approvedCount}`;
  }

  function hideUndoButton() {
    const btn = document.getElementById("dUndoBtn");
    if (btn) btn.style.display = "none";
  }

  function armUndo(payload) {
    if (lastDeleted?.timer) clearTimeout(lastDeleted.timer);
    const timer = setTimeout(() => {
      lastDeleted = null;
      hideUndoButton();
    }, UNDO_MS);
    lastDeleted = { ...payload, timer };
    const btn = document.getElementById("dUndoBtn");
    if (btn && isAdmin()) {
      btn.style.display = "inline-flex";
      btn.textContent = "↩ استرجاع آخر محذوف (5ث)";
    }
  }

  function undoLastDelete() {
    if (!isAdmin() || !lastDeleted) return;
    clearTimeout(lastDeleted.timer);
    if (Array.isArray(lastDeleted.snapshotAll)) {
      write(K_CONTRIB, lastDeleted.snapshotAll);
    } else if (lastDeleted.item) {
      const arr = read(K_CONTRIB, []);
      const idx = Math.max(0, Math.min(arr.length, lastDeleted.index ?? 0));
      arr.splice(idx, 0, lastDeleted.item);
      write(K_CONTRIB, arr);
    }
    lastDeleted = null;
    hideUndoButton();
    notify("تم استرجاع التعليق المحذوف ✅");
    rebuildList();
  }

  function rebuildList() {
    const listEl = document.getElementById("dContribList");
    if (!listEl) return;
    const arr = read(K_CONTRIB, []);
    const admin = isAdmin();
    const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));
    const visible = admin ? arr.map((c, i) => ({ c, i })) : arr.map((c, i) => ({ c, i })).filter(x => x.c.approved);

    listEl.innerHTML = visible.length
      ? visible.map(({ c, i }) => {
          const stars = Math.max(1, Math.min(5, Number(c.stars) || 5));
          return `
            <li>
              <span>
                <strong>${esc(c.author || "صديق")}</strong>: ${esc(c.text || "")}
                ${admin ? `— <em>${c.approved ? "معتمد" : "مراجعة"}</em>` : ""}
                <span class="tag ok im-stars-tag">${"★".repeat(stars)}${"☆".repeat(5 - stars)} (${stars}/5)</span>
              </span>
              ${admin ? `
                <span class="row" style="gap:6px;">
                  <button type="button" data-mod-toggle="${i}">${c.approved ? "إخفاء" : "اعتماد"}</button>
                  <button type="button" data-mod-del="${i}" style="border-color:#ef4444;color:#fecaca;">حذف</button>
                </span>
              ` : ""}
            </li>
          `;
        }).join("")
      : `<li><span>لا توجد تعليقات معتمدة حالياً.</span></li>`;

    if (admin) {
      listEl.querySelectorAll("[data-mod-toggle]").forEach(b => {
        b.addEventListener("click", () => {
          const idx = Number(b.dataset.modToggle);
          const arrNow = read(K_CONTRIB, []);
          if (!arrNow[idx]) return;
          arrNow[idx].approved = !arrNow[idx].approved;
          write(K_CONTRIB, arrNow);
          notify(arrNow[idx].approved ? "تم اعتماد التعليق" : "تم إخفاء التعليق");
          rebuildList();
        });
      });

      listEl.querySelectorAll("[data-mod-del]").forEach(b => {
        b.addEventListener("click", () => {
          const idx = Number(b.dataset.modDel);
          if (!confirm("تأكيد حذف التعليق نهائياً؟")) return;
          const arrNow = read(K_CONTRIB, []);
          const [removed] = arrNow.splice(idx, 1);
          if (!removed) return;
          write(K_CONTRIB, arrNow);
          armUndo({ item: removed, index: idx });
          notify("تم الحذف — لديك 5 ثوانٍ للاسترجاع");
          rebuildList();
        });
      });
    }

    const bulk = document.getElementById("dModBulkBar");
    if (bulk) bulk.style.display = admin ? "flex" : "none";
    const lockBtn = document.getElementById("dAdminLockBtn");
    if (lockBtn) lockBtn.textContent = admin ? "🔓 قفل وضع المشرف" : "🔐 دخول المشرف";
    const undoBtn = document.getElementById("dUndoBtn");
    if (undoBtn && !admin) undoBtn.style.display = "none";

    refreshStarsSummary();
  }

  function mountAdminBar() {
    const listEl = document.getElementById("dContribList");
    if (!listEl || document.getElementById("dAdminBar")) return;

    const topBar = document.createElement("div");
    topBar.id = "dAdminBar";
    topBar.className = "row";
    topBar.style.cssText = "gap:6px;margin-bottom:8px;flex-wrap:wrap;justify-content:space-between;";
    topBar.innerHTML = `
      <span class="row" style="gap:6px;">
        <button id="dAdminLockBtn" type="button">🔐 دخول المشرف</button>
        <button id="dUndoBtn" type="button" style="display:none;border-color:#38bdf8;">↩ استرجاع آخر محذوف (5ث)</button>
      </span>
      <div id="dModBulkBar" class="row" style="gap:6px;display:none;">
        <button id="dApproveAllBtn" type="button">✅ اعتماد الكل</button>
        <button id="dClearAllBtn" type="button" style="border-color:#ef4444;color:#fecaca;">🗑 حذف الكل</button>
      </div>
    `;
    listEl.insertAdjacentElement("beforebegin", topBar);

    document.getElementById("dUndoBtn")?.addEventListener("click", undoLastDelete);

    document.getElementById("dAdminLockBtn")?.addEventListener("click", () => {
      if (isAdmin()) {
        sessionStorage.removeItem(K_ADMIN);
        lastDeleted = null;
        hideUndoButton();
        notify("تم قفل وضع المشرف");
        rebuildList();
        return;
      }
      const pass = prompt("أدخل رمز المشرف:");
      if (pass === ADMIN_PASS_HASH) {
        sessionStorage.setItem(K_ADMIN, "1");
        notify("تم فتح صلاحيات المشرف ✅");
        rebuildList();
      } else if (pass !== null) {
        notify("الرمز غير صحيح");
      }
    });

    document.getElementById("dApproveAllBtn")?.addEventListener("click", () => {
      if (!isAdmin()) return;
      write(K_CONTRIB, read(K_CONTRIB, []).map(x => ({ ...x, approved: true })));
      notify("تم اعتماد جميع التعليقات");
      rebuildList();
    });

    document.getElementById("dClearAllBtn")?.addEventListener("click", () => {
      if (!isAdmin() || !confirm("حذف كل التعليقات نهائياً؟")) return;
      const snapshotAll = read(K_CONTRIB, []);
      write(K_CONTRIB, []);
      armUndo({ snapshotAll });
      notify("تم مسح الكل — لديك 5 ثوانٍ للاسترجاع");
      rebuildList();
    });

    document.getElementById("dAddContrib")?.addEventListener("click", () => setTimeout(rebuildList, 80));
  }

  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
      mountAdminBar();
      rebuildList();
    }, 450);
  });
})();
