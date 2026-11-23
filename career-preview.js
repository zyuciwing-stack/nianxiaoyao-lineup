"use strict";

(() => {
  const triggerSelector = "[data-career-preview]";
  const card = document.createElement("aside");
  card.className = "career-preview";
  card.hidden = true;
  card.innerHTML = `
    <button type="button" class="career-preview-close" aria-label="关闭职业预览">×</button>
    <div class="career-preview-stage">
      <canvas aria-hidden="true" hidden></canvas>
      <img class="portrait-still" alt="" hidden>
      <canvas class="portrait-canvas" role="img" aria-label="张郃的立体角色，可左右拖动查看" hidden></canvas>
      <span class="career-preview-status" role="status"></span>
    </div>
    <div class="career-preview-caption">
      <strong id="career-preview-name" class="career-preview-name"></strong>
      <span class="career-preview-career"></span>
      <span class="career-preview-motif" hidden></span>
      <div class="portrait-actions" hidden>
        <button type="button" data-spin aria-pressed="true">暂停旋转</button>
        <button type="button" data-front>回到正面</button>
      </div>
    </div>`;
  document.body.append(card);
  document.body.classList.add("career-previews-enabled");

  const stage = card.querySelector(".career-preview-stage");
  const canvas = card.querySelector("canvas");
  const name = card.querySelector(".career-preview-name");
  const career = card.querySelector(".career-preview-career");
  const motif = card.querySelector(".career-preview-motif");
  const status = card.querySelector(".career-preview-status");
  const close = card.querySelector(".career-preview-close");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let current = null;
  let timer = 0;
  let scenePromise;
  let scene;
  const portraitCanvas = card.querySelector(".portrait-canvas");
  const still = card.querySelector(".portrait-still");
  const actions = card.querySelector(".portrait-actions");
  const spinButton = actions.querySelector("[data-spin]");
  let portraitPromise, portrait, spinning, leaveTimer;
  function toggleSpin(value) {
    spinning=value;
    portrait?.setSpin(value);
    spinButton.textContent=value ? "暂停旋转" : "自动旋转";
    spinButton.setAttribute("aria-pressed",String(value));
  }
  spinButton.addEventListener("click",() => toggleSpin(!spinning));
  actions.querySelector("[data-front]").addEventListener("click",() => {
    toggleSpin(false); portrait?.front();
  });
  portraitCanvas.addEventListener("keydown",e => {
    if (!["ArrowLeft","ArrowRight"].includes(e.key)) return;
    e.preventDefault(); toggleSpin(false); portrait?.turn(e.key === "ArrowLeft" ? -.20 : .20);
  });
  function cancelLeave() { clearTimeout(leaveTimer); }
  function delayLeave() {
    cancelLeave(); leaveTimer=setTimeout(() => {
      if (!current?.opener && !card.matches(":hover") && !card.contains(document.activeElement)) hide();
    }, 320);
  }
  card.addEventListener("pointerenter", cancelLeave);
  card.addEventListener("pointerleave", () => { if (!current?.opener) delayLeave(); });

  function hide(restoreFocus = false) {
    const previous = current;
    clearTimeout(timer);
    cancelLeave();
    current = null;
    card.hidden = true;
    scene?.stop();
    portrait?.stop();
    if (restoreFocus) previous?.opener?.focus();
  }

  function position() {
    if (!current) return;
    const anchor = current.trigger;
    if (!anchor.isConnected || !anchor.getClientRects().length) {
      hide();
      return;
    }
    if (card.hidden || current.opener) return;
    const bounds = anchor.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    if (bounds.bottom < 0 || bounds.top > height) {
      hide();
      return;
    }
    const right = bounds.right + 9;
    const left = bounds.left - card.offsetWidth - 9;
    const fitsRight = right + card.offsetWidth < width - 8;
    const fitsBeside = fitsRight || left >= 8;
    const x = fitsBeside ? (fitsRight ? right : left) : bounds.left;
    const rowCenter = bounds.top + (bounds.height - card.offsetHeight) / 2;
    const below = bounds.bottom + 9;
    const y = fitsBeside ? rowCenter : (below + card.offsetHeight < height - 8 ? below : bounds.top - card.offsetHeight - 9);
    card.style.left = Math.max(8, Math.min(width - card.offsetWidth - 8, x)) + "px";
    card.style.top = Math.max(8, Math.min(height - card.offsetHeight - 8, y)) + "px";
  }

  async function show(selection) {
    if (selection !== current) return;
    const { trigger, opener } = selection;
    name.textContent = trigger.textContent.trim();
    career.textContent = trigger.dataset.careerPreview;
    motif.hidden = true;
    card.style.removeProperty("--preview-accent");
    canvas.hidden = true;
    const personal = trigger.dataset.memberPreview === "zhang-he";
    card.classList.toggle("is-personal",personal);
    portraitCanvas.hidden=true;
    still.hidden=!personal;
    actions.hidden=true;
    status.hidden = false;
    status.textContent = "正在载入职业模型…";
    card.classList.toggle("is-touch", Boolean(opener));
    card.setAttribute("role", opener || personal ? "dialog" : "tooltip");
    card.setAttribute("aria-labelledby", name.id);
    card.style.removeProperty("left");
    card.style.removeProperty("top");
    card.hidden = false;
    position();
    if (opener) close.focus({ preventScroll: true });

    if (personal) {
      still.src ||= "./assets/zhang-he/portrait.webp";
      motif.textContent="正面取自游戏实录，侧面和背面为推演。";
      motif.hidden=false;
      status.hidden=true;
      try {
        portraitPromise ||= import("./zhang-he-scene.mjs")
          .then(module => module.createPortraitViewer(portraitCanvas))
          .catch(error => { portraitPromise=null; throw error; });
        portrait=await portraitPromise;
        if (current !== selection) return;
        portraitCanvas.hidden=false; portraitCanvas.tabIndex=0;
        portrait.show(!reduceMotion.matches);
        toggleSpin(!reduceMotion.matches);
        still.hidden=true;
        actions.hidden=false;
      } catch {
        if (current !== selection) return;
        motif.textContent="当前设备显示模型的正面预览。";
      }
      position();
      return;
    }

    try {
      scenePromise ||= import("./career-preview-scene.mjs").catch(error => {
        scenePromise = null;
        throw error;
      });
      const { createCareerScene } = await scenePromise;
      if (selection !== current) return;
      scene ||= createCareerScene(canvas);
      const result = scene.show(career.textContent, stage.clientWidth, stage.clientHeight, reduceMotion.matches);
      if (!result) {
        status.textContent = "这个职业暂无模型";
        return;
      }
      card.style.setProperty("--preview-accent", result.accent);
      motif.textContent = result.motif;
      motif.hidden = !result.motif;
      canvas.hidden = false;
      status.hidden = true;
    } catch {
      if (selection === current) status.textContent = "暂时无法显示 3D 模型";
    }
    position();
  }

  function select(trigger, opener = null, delay = 0) {
    if (current?.trigger === trigger && current.opener === opener) return;
    hide();
    const selection = { trigger, opener };
    current = selection;
    if (delay) timer = window.setTimeout(() => show(selection), delay);
    else show(selection);
  }

  document.addEventListener("pointerover", event => {
    if (event.pointerType === "touch" || current?.opener) return;
    const trigger = event.target.closest(triggerSelector);
    if (trigger) { cancelLeave(); select(trigger, null, 140); }
  });
  document.addEventListener("pointerout", event => {
    if (event.pointerType === "touch" || !current || current.opener) return;
    const trigger = event.target.closest(triggerSelector);
    if (trigger === current.trigger && !trigger.contains(event.relatedTarget)) {
      if (trigger.dataset.memberPreview) delayLeave();
      else hide();
    }
  });
  document.addEventListener("focusin", event => {
    if (!current?.opener && event.target.matches(triggerSelector + ":focus-visible")) select(event.target);
  });
  document.addEventListener("focusout", event => {
    if (card.contains(event.relatedTarget)) return;
    if (current?.trigger === event.target && !current.opener && !event.target.matches(":hover")) hide();
    if (card.contains(event.target) && current && !current.opener && !card.matches(":hover")) delayLeave();
  });
  document.addEventListener("click", event => {
    const opener = event.target.closest(".seat-preview-button");
    if (opener) {
      if (current?.opener === opener) hide(true);
      else select(opener.parentElement.querySelector(triggerSelector), opener);
    } else if (current && !card.contains(event.target)) {
      hide();
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && current) hide(true);
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) hide(); });
  close.addEventListener("click", () => hide(true));
  window.addEventListener("scroll", position, { passive: true, capture: true });
  window.addEventListener("resize", () => {
    if (!card.hidden && !canvas.hidden) scene?.resize(stage.clientWidth, stage.clientHeight);
    position();
  });
  reduceMotion.addEventListener("change", () => {
    scene?.setReducedMotion(reduceMotion.matches);
    if (current?.trigger.dataset.memberPreview) toggleSpin(!reduceMotion.matches);
  });
  new MutationObserver(position).observe(document.querySelector("main"), {
    subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"]
  });
  if (new URLSearchParams(location.search).get("member") === "zhang-he" && location.hash === "#roster") {
    const target=document.querySelector("#roster-rows [data-member-preview='zhang-he']");
    if (target) {
      target.scrollIntoView({block:"center"});
      select(target, target.parentElement.querySelector(".seat-preview-button") || target);
    }
  }
})();
