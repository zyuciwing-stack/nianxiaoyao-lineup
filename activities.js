"use strict";

const matchActivities = (() => {
  const kinds = {guild:"帮战",territory:"领地战",wanren:"万仞比赛",match:"约战／比赛"};
  const statuses = ["","出席","迟到","请假","缺席"];
  const isClub = kind => kind === "territory" || kind === "wanren";
  const today = () => new Intl.DateTimeFormat("en-CA",{
    timeZone:"Asia/Hong_Kong",year:"numeric",month:"2-digit",day:"2-digit"
  }).format(new Date());
  const iso = day => day.toISOString().slice(0,10);
  const utc = day => new Date(day + "T00:00:00Z");
  let draft = null;
  let clubTab = "events";

  function dateValue(value, required = false) {
    if (value === "" && !required) return value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(+utc(value)) || iso(utc(value)) !== value) {
      throw new Error("请填写有效日期");
    }
    return value;
  }

  function validate(input) {
    if (input == null) return {club:[],schedule:{territory:"",wanren:""},events:[]};
    if (!isRecord(input) || !Array.isArray(input.club) || input.club.length > memberLimit ||
        !Array.isArray(input.events) || !isRecord(input.schedule)) throw new Error("活动备份格式无效");
    const clubIds = new Set(), names = new Set();
    const club = input.club.map(row => {
      const id = safeId(row.id), name = safeText(row.name,60).trim();
      if (!name || clubIds.has(id) || names.has(name) || !["",...careers].includes(row.career)) {
        throw new Error("俱乐部名册有重名或无效字段");
      }
      clubIds.add(id);
      names.add(name);
      return {id,name,career:row.career,guildId:row.guildId ? safeId(row.guildId) : ""};
    });
    const schedule = {territory:dateValue(input.schedule.territory),wanren:dateValue(input.schedule.wanren)};
    if (schedule.territory && utc(schedule.territory).getUTCDay() !== 6) throw new Error("领地战起始日必须是周六");
    const eventIds = new Set();
    const events = input.events.map(event => {
      const id = safeId(event.id);
      if (eventIds.has(id) || !Object.hasOwn(kinds,event.kind) || !Array.isArray(event.entries) ||
          event.entries.length > memberLimit) throw new Error("场次格式无效");
      eventIds.add(id);
      const entryNames = new Set(), guildIds = new Set(), eventClubIds = new Set();
      const entries = event.entries.map(row => {
        const name = safeText(row.name,60).trim();
        const guildId = row.guildId ? safeId(row.guildId) : "", clubId = row.clubId ? safeId(row.clubId) : "";
        if (!name || !statuses.includes(row.status) || !["",...careers].includes(row.career) || entryNames.has(name) ||
            (guildId && guildIds.has(guildId)) || (clubId && eventClubIds.has(clubId))) {
          throw new Error("场次名单有重复或无效字段");
        }
        entryNames.add(name);
        if (guildId) guildIds.add(guildId);
        if (clubId) eventClubIds.add(clubId);
        return {name,guildId,clubId,career:row.career,assignment:safeText(row.assignment,60),status:row.status};
      });
      return {id,kind:event.kind,date:dateValue(event.date,true),title:safeText(event.title,80),
        opponent:safeText(event.opponent,60),notes:safeText(event.notes,300),entries};
    });
    return {club,schedule,events};
  }

  function remapGuildIds(data, ids) {
    const remap = row => ({...row,guildId:ids.get(row.guildId) || row.guildId});
    return {
      ...data,
      club:data.club.map(remap),
      events:data.events.map(event => {
        const seen = new Set();
        return {...event,entries:event.entries.map(row => {
          const updated = remap(row);
          if (updated.guildId && seen.has(updated.guildId)) updated.guildId = "";
          if (updated.guildId) seen.add(updated.guildId);
          return updated;
        })};
      })
    };
  }

  function nextDate(kind, anchor, from = today()) {
    if (!anchor || anchor >= from) return anchor;
    const first = utc(anchor);
    if (kind === "territory") {
      const interval = 14 * 86400000;
      return iso(new Date(+first + Math.ceil((+utc(from) - +first) / interval) * interval));
    }
    const next = utc(from);
    const diff = (next.getUTCFullYear() - first.getUTCFullYear()) * 12 + next.getUTCMonth() - first.getUTCMonth();
    const offset = Math.floor(diff / 6) * 6;
    const monthWithAnchorDay = months => {
      const target = new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth() + months,1));
      const last = new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth() + 1,0)).getUTCDate();
      target.setUTCDate(Math.min(first.getUTCDate(),last));
      return iso(target);
    };
    const candidate = monthWithAnchorDay(offset);
    return candidate >= from ? candidate : monthWithAnchorDay(offset + 6);
  }

  function eventsFor(scope) {
    return state.activities.events.filter(event =>
      scope === "club" ? isClub(event.kind) : scope === "match" ? event.kind === "match" : true)
      .sort((a,b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title,"zh-CN"));
  }

  function attendance(events, idKey) {
    const rows = new Map();
    for (const event of events) {
      for (const entry of event.entries) {
        if (!entry[idKey] || !entry.status) continue;
        const aggregate = rows.get(entry[idKey]) || {name:entry.name,出席:0,迟到:0,请假:0,缺席:0};
        aggregate[entry.status]++;
        rows.set(entry[idKey],aggregate);
      }
    }
    return rows;
  }

  function summaryPanel(scope) {
    return '<section class="panel activity-panel"><div class="activity-heading"><h2>考勤汇总</h2>' +
      '<button type="button" class="button" data-attendance-csv>导出 CSV</button></div>' +
      '<div class="activity-filters"><label>起始日期<input type="date" id="attendance-from"></label>' +
      '<label>结束日期<input type="date" id="attendance-to"></label><label>活动<select id="attendance-kind">' +
      option("","全部活动",true) +
      Object.keys(kinds).filter(kind => scope !== "club" || isClub(kind))
        .map(kind => option(kind,kinds[kind],false)).join("") +
      '</select></label></div><div class="table-wrap"><table><thead><tr><th>成员</th>' +
      statuses.slice(1).map(status => '<th>' + status + '</th>').join("") +
      '</tr></thead><tbody id="attendance-rows"></tbody></table></div></section>';
  }

  function bindSummary(scope) {
    const readRows = () => {
      const from = $("#attendance-from").value, to = $("#attendance-to").value, kind = $("#attendance-kind").value;
      const selected = eventsFor(scope).filter(event => (!from || event.date >= from) &&
        (!to || event.date <= to) && (!kind || event.kind === kind));
      return [...attendance(selected,scope === "club" ? "clubId" : "guildId")].map(([id, row]) => {
        const current = scope === "club" ? state.activities.club.find(person => person.id === id) : memberById(id);
        return [current?.name || row.name,...statuses.slice(1).map(status => row[status])];
      });
    };
    const render = () => {
      $("#attendance-rows").innerHTML = readRows().map(row =>
        '<tr>' + row.map(value => '<td>' + esc(value) + '</td>').join("") + '</tr>').join("") ||
        '<tr><td colspan="5" class="table-empty">所选范围内暂无已登记的考勤。</td></tr>';
    };
    for (const key of ["from","to","kind"]) $("#attendance-" + key).onchange = render;
    $("[data-attendance-csv]").onclick = () => downloadCsv(
      scope === "club" ? "俱乐部考勤.csv" : "帮会考勤.csv",
      [["成员",...statuses.slice(1)],...readRows()]
    );
    render();
  }

  function downloadCsv(name, rows) {
    const csv = rows.map(row => row.map(value => {
      const cell = String(value).replace(/^[=+\-@\t\r]/u, ch => "'" + ch).replaceAll('"','""');
      return '"' + cell + '"';
    }).join(",")).join("\r\n");
    saveBlob(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}),name);
  }

  function eventList(scope) {
    const events = eventsFor(scope);
    return '<section class="panel activity-panel"><h2>场次记录</h2>' +
      (events.length ? '<ul class="activity-events">' + events.map(event =>
        '<li><button type="button" data-activity-open="' + event.id + '"><span><strong>' +
        esc(event.title || kinds[event.kind]) + '</strong><small>' + event.date + ' · ' + kinds[event.kind] +
        (event.opponent ? ' · ' + esc(event.opponent) : '') + '</small></span><span>' +
        event.entries.filter(entry => entry.status).length + '/' + event.entries.length + ' 已登记 ›</span></button></li>'
      ).join("") + '</ul>' : '<p class="activity-empty">暂无已保存的场次。</p>') + '</section>';
  }

  function openEvent(event) {
    draft = structuredClone(event);
    clubTab = "events";
    const page = isClub(draft.kind) ? "club" : draft.kind === "match" ? "matches" : "guild-attendance";
    changePage(page);
  }

  function newEvent(kind, date = "") {
    return {id:newId("e"),kind,date,title:"",opponent:"",notes:"",entries:[]};
  }

  function eventOnDate(kind, date) {
    return state.activities.events.find(item => item.kind === kind && item.date === date);
  }

  function recordLineup() {
    const date = state.date || today(), title = state.title || kinds.guild;
    const existing = state.activities.events.find(event => event.kind === "guild" && event.date === date && event.title === title);
    const event = structuredClone(existing || {...newEvent("guild",date),title});
    for (const seat of allSeats) {
      const member = memberById(state.slots[seat.id]);
      if (member && !event.entries.some(entry => entry.guildId === member.id)) {
        event.entries.push({name:member.name,career:member.career,guildId:member.id,clubId:"",
          assignment:seat.label,status:""});
      }
    }
    openEvent(event);
  }

  function entryRow(row = {}, index) {
    const label = '第 ' + (index + 1) + ' 行 ';
    return '<tr><td data-column="游戏 ID"><input data-field="name" maxlength="60" list="activity-member-options" value="' +
      esc(row.name) + '" aria-label="' + label + '游戏 ID"></td><td data-column="职业"><select data-field="career" aria-label="' +
      label + '职业">' + careerOptions(row.career || "","待补") + '</select></td><td data-column="队伍／任务"><input data-field="assignment" maxlength="60" value="' +
      esc(row.assignment) + '" aria-label="' + label + '队伍或任务"></td><td data-column="考勤"><select data-field="status" aria-label="' +
      label + '考勤">' + statuses.map(status => option(status,status || "待登记",status === (row.status || ""))).join("") +
      '</select></td><td><button type="button" class="link" data-remove-entry aria-label="' + label + '移除">移除</button></td></tr>';
  }

  function eventEditor(event) {
    const localList = isClub(event.kind) ? state.activities.club : state.members;
    const saved = state.activities.events.some(item => item.id === event.id);
    const rowCount = Math.max(event.entries.length,isClub(event.kind) ? 1 : 6);
    return '<section class="panel activity-panel" id="activity-editor"><div class="activity-heading"><h2>' +
      (saved ? "编辑场次" : event.kind === "match" ? "约战／比赛空表" : "登记" + kinds[event.kind]) +
      '</h2>' + (saved ? '<button class="button" data-close-event type="button">新建场次</button>' : "") +
      '</div><form id="activity-form"><div class="activity-fields"><label>日期<input name="date" type="date" required value="' +
      event.date + '"></label><label>场次名称<input name="title" maxlength="80" placeholder="' + kinds[event.kind] +
      '" value="' + esc(event.title) + '"></label><label>对手<input name="opponent" maxlength="60" placeholder="选填" value="' +
      esc(event.opponent) + '"></label></div><label class="activity-notes">备注<textarea name="notes" maxlength="300" rows="2" placeholder="集合时间、比赛安排等">' +
      esc(event.notes) + '</textarea></label><div class="table-wrap"><table class="activity-entry-table"><thead><tr><th>游戏 ID</th>' +
      '<th>职业</th><th>队伍／任务</th><th>考勤</th><th>操作</th></tr></thead><tbody id="activity-entries">' +
      Array.from({length:rowCount},(_,index) => entryRow(event.entries[index],index)).join("") +
      '</tbody></table></div><datalist id="activity-member-options">' +
      localList.map(member => option(member.name,member.name,false)).join("") + '</datalist>' +
      '<p class="activity-error" id="activity-error" role="alert"></p><div class="activity-actions">' +
      '<button class="button" type="button" data-add-entry>添加一行</button>' +
      (isClub(event.kind) ? '<button class="button" type="button" data-fill-club>加入俱乐部名册</button>' : '') +
      '<button class="button" type="button" data-mark-attending>将待登记的成员记为出席</button>' +
      (saved ? '<button class="button danger" type="button" data-delete-activity>删除场次</button>' : '') +
      '<button class="button primary" type="submit">保存场次</button></div></form></section>';
  }

  function resolveEntry(event, fields) {
    const historical = event.entries.find(entry => entry.name === fields.name);
    if (historical) return {...historical,...fields};
    if (isClub(event.kind)) {
      const member = state.activities.club.find(person => person.name === fields.name);
      if (!member) throw new Error('请先在俱乐部名册登记「' + fields.name + '」');
      return {...fields,career:fields.career || member.career,clubId:member.id,
        guildId:memberById(member.guildId)?.id || ""};
    }
    const member = state.members.find(person => person.name === fields.name) ||
      state.members.find(person => person.name === correctedName(fields.name));
    if (!member && event.kind === "guild") throw new Error('请先在帮会名册登记「' + fields.name + '」');
    return {...fields,name:member?.name || fields.name,career:fields.career || member?.career || "",
      guildId:member?.id || "",clubId:""};
  }

  function bindEditor(event) {
    const form = $("#activity-form"), table = $("#activity-entries");
    const append = row => table.insertAdjacentHTML("beforeend",entryRow(row,table.rows.length));
    $("[data-add-entry]").onclick = () => {
      if (table.rows.length < memberLimit) append();
      else toast("已达到场次名单人数上限");
    };
    table.onclick = click => {
      if (click.target.closest("[data-remove-entry]")) click.target.closest("tr").remove();
    };
    const listedCareer = name => (isClub(event.kind) ? state.activities.club : state.members)
      .find(member => member.name === name || member.name === correctedName(name))?.career;
    table.onchange = edit => {
      if (edit.target.dataset.field !== "name") return;
      const career = edit.target.closest("tr").querySelector('[data-field="career"]');
      if (!career.value) career.value = listedCareer(edit.target.value.trim()) || "";
    };
    $("[data-mark-attending]").onclick = () => {
      for (const row of table.rows) {
        const status = row.querySelector('[data-field="status"]');
        if (row.querySelector('[data-field="name"]').value.trim() && !status.value) status.value = "出席";
      }
    };
    const fill = $("[data-fill-club]");
    if (fill) fill.onclick = () => {
      const present = new Set([...table.querySelectorAll('[data-field="name"]')].map(input => input.value.trim()));
      for (const member of state.activities.club) {
        if (present.has(member.name) || table.rows.length >= memberLimit) continue;
        const empty = [...table.rows].find(row => !row.querySelector('[data-field="name"]').value.trim());
        if (empty) {
          empty.querySelector('[data-field="name"]').value = member.name;
          empty.querySelector('[data-field="career"]').value = member.career;
        } else append(member);
      }
    };
    const close = $("[data-close-event]");
    if (close) close.onclick = () => openEvent(newEvent(event.kind,event.kind === "match" ? "" : today()));
    const remove = $("[data-delete-activity]");
    if (remove) remove.onclick = () => confirmAction("删除场次",
      "将删除「" + (event.title || kinds[event.kind]) + "」及这场的考勤，汇总会随之更新。",() => {
        state.activities.events = state.activities.events.filter(item => item.id !== event.id);
        draft = null;
        commit("已删除场次");
      });
    form.onsubmit = submit => {
      submit.preventDefault();
      try {
        const entries = [...table.rows].map(row => Object.fromEntries([...row.querySelectorAll("[data-field]")]
          .map(field => [field.dataset.field,field.value.trim()]))).filter(row => row.name)
          .map(row => resolveEntry(event,row));
        const fields = Object.fromEntries(new FormData(form));
        for (const field of Object.keys(fields)) fields[field] = fields[field].trim();
        const updated = {...event,...fields,entries,title:fields.title || kinds[event.kind]};
        if (isClub(updated.kind) && state.activities.events.some(item =>
          item.id !== updated.id && item.kind === updated.kind && item.date === updated.date)) {
          throw new Error("该活动在当天已有记录，请打开原场次编辑");
        }
        const events = [...state.activities.events.filter(item => item.id !== event.id),updated];
        state.activities = validate({...state.activities,events});
        draft = updated;
        commit("场次和考勤已保存");
      } catch (error) { $("#activity-error").textContent = error.message; }
    };
  }

  function bindEvents(scope, event) {
    for (const button of document.querySelectorAll("#" + activePage + " [data-activity-open]")) {
      button.onclick = () => openEvent(state.activities.events.find(item => item.id === button.dataset.activityOpen));
    }
    if (event) bindEditor(event);
    if (scope !== "match") bindSummary(scope);
  }

  function renderGuild() {
    const event = draft?.kind === "guild" ? draft : null;
    $("#guild-attendance-content").innerHTML = '<div class="page-head"><div><h1>帮会考勤</h1>' +
      '<p>汇总帮会成员的帮战、领地战、万仞比赛和约战出席记录。</p></div>' +
      '<button type="button" class="button primary" id="guild-event-new">新增帮战场次</button></div>' +
      (event ? eventEditor(event) : "") + '<div class="activity-columns">' +
      summaryPanel("guild") + eventList("guild") + '</div>';
    $("#guild-event-new").onclick = () => openEvent(newEvent("guild",today()));
    bindEvents("guild",event);
  }

  function renderMatches() {
    if (draft?.kind !== "match") draft = newEvent("match");
    $("#matches-content").innerHTML = '<div class="page-head"><div><h1>约战／比赛</h1>' +
      '<p>直接填写对手和出战名单。已登记的帮会成员考勤会计入帮会汇总。</p></div>' +
      '<button class="button primary" id="new-match" type="button">新建空表</button></div>' +
      eventEditor(draft) + eventList("match");
    $("#new-match").onclick = () => openEvent(newEvent("match"));
    bindEvents("match",draft);
  }

  function clubEditor(member) {
    const row = member || {name:"",career:"",guildId:""};
    showDialog(member ? "编辑俱乐部成员" : "添加俱乐部成员","关联后，新场次的俱乐部考勤也会记入对应帮会成员。",
      '<form class="modal-form" id="club-member-form"><label>游戏 ID<input name="name" maxlength="60" required value="' +
      esc(row.name) + '"></label><label>职业<select name="career">' + careerOptions(row.career,"待补") +
      '</select></label><label>关联帮会成员<select name="guildId">' + option("","不关联",!row.guildId) +
      state.members.map(person => option(person.id,person.name,person.id === row.guildId)).join("") +
      '</select></label><p class="activity-error" role="alert"></p>' +
      '<div class="modal-actions"><button class="button primary" type="submit">保存成员</button>' +
      (member ? '<button class="button danger" type="button" data-remove-club>移出俱乐部名册</button>' : "") + '</div></form>');
    const form = $("#club-member-form");
    if (!member) form.elements.name.onchange = () => {
      const name = form.elements.name.value.trim();
      const guildMember = state.members.find(person => person.name === name);
      if (!guildMember || state.activities.club.some(person => person.guildId === guildMember.id)) return;
      form.elements.guildId.value = guildMember.id;
      if (!form.elements.career.value) form.elements.career.value = guildMember.career;
    };
    form.onsubmit = submit => {
      submit.preventDefault();
      const fields = Object.fromEntries(new FormData(form));
      fields.name = fields.name.trim();
      if (fields.guildId && state.activities.club.some(person => person.guildId === fields.guildId && person.id !== member?.id)) {
        form.querySelector(".activity-error").textContent = "该帮会成员已关联其他俱乐部成员。";
        return;
      }
      try {
        const updated = {...fields,id:member?.id || newId("c")};
        const club = member ? state.activities.club.map(person => person.id === member.id ? updated : person) :
          [...state.activities.club,updated];
        state.activities = validate({...state.activities,club});
        modal.close();
        commit("俱乐部成员已保存");
      } catch (error) { form.querySelector(".activity-error").textContent = error.message; }
    };
    if (member) $("[data-remove-club]").onclick = () => confirmAction("移出俱乐部名册",
      "将「" + member.name + "」移出俱乐部名册。已登记的场次仍可查阅。",() => {
        state.activities.club = state.activities.club.filter(person => person.id !== member.id);
        commit("已移出俱乐部名册");
      });
  }

  function addClubNames() {
    showDialog("批量添加俱乐部成员","每行一个游戏 ID。同名的帮会成员会自动关联，可在名册里修改。",
      '<form class="modal-form" id="club-batch-form"><label>游戏 ID<textarea name="names" class="modal-copy" required></textarea></label>' +
      '<p class="activity-error" role="alert"></p><div class="modal-actions">' +
      '<button class="button primary" type="submit">添加成员</button></div></form>');
    const form = $("#club-batch-form");
    form.onsubmit = submit => {
      submit.preventDefault();
      const club = [...state.activities.club];
      const names = new Set(club.map(person => person.name));
      const linked = new Set(club.map(person => person.guildId));
      for (const text of form.elements.names.value.split(/\r?\n/u)) {
        const name = text.trim();
        if (!name || names.has(name)) continue;
        const person = state.members.find(member => member.name === name && !linked.has(member.id));
        club.push({id:newId("c"),name,career:person?.career || "",guildId:person?.id || ""});
        names.add(name);
        if (person) linked.add(person.id);
      }
      try {
        const added = club.length - state.activities.club.length;
        state.activities = validate({...state.activities,club});
        modal.close();
        commit("已添加 " + added + " 名俱乐部成员");
      } catch (error) { form.querySelector(".activity-error").textContent = error.message; }
    };
  }

  function clubSchedule() {
    const schedule = state.activities.schedule;
    return '<div class="club-calendar">' + ["territory","wanren"].map(kind => {
      const date = nextDate(kind,schedule[kind]);
      return '<article class="panel activity-panel"><h2>' + kinds[kind] + '</h2><p>' +
        (kind === "territory" ? "每两周的周六" : "每半年一次") + '</p><strong class="club-next">' +
        (date ? "下一场 " + date : "待设定首场日期") + '</strong><div class="activity-actions">' +
        '<button class="button primary" type="button" data-club-kind="' + kind + '">登记场次</button>' +
        '</div></article>';
    }).join("") + '</div><details class="panel activity-panel"><summary>设置活动日历</summary>' +
      '<form id="club-schedule" class="activity-fields"><label>领地战首场（周六）<input type="date" name="territory" value="' +
      schedule.territory + '"></label><label>万仞比赛首场<input type="date" name="wanren" value="' +
      schedule.wanren + '"></label><button class="button" type="submit">保存日历</button><p class="activity-error" role="alert"></p></form></details>';
  }

  function renderClub() {
    const event = draft && isClub(draft.kind) ? draft : null;
    const club = state.activities.club;
    const roster = '<section class="panel activity-panel"><div class="activity-heading"><h2>俱乐部名册</h2>' +
      '<div class="toolbar"><button type="button" class="button" id="club-batch-members">批量添加</button>' +
      '<button type="button" class="button primary" id="club-add-member">添加成员</button></div></div>' +
      '<div class="table-wrap"><table><thead><tr><th>游戏 ID</th><th>职业</th><th>关联的帮会成员</th><th>操作</th>' +
      '</tr></thead><tbody>' + (club.map(person => '<tr><td>' + esc(person.name) + '</td><td>' +
      badge(person.career) + '</td><td>' + esc(memberById(person.guildId)?.name || (person.guildId ? "已离帮或待重新关联" : "未关联")) +
      '</td><td><button type="button" class="link" data-club-editor="' + person.id + '">编辑</button></td></tr>').join("") ||
      '<tr><td colspan="4" class="table-empty">俱乐部名册还是空的，点击「添加成员」开始。</td></tr>') +
      '</tbody></table></div></section>';
    $("#club-content").innerHTML = '<div class="page-head"><div><h1>俱乐部</h1><p>独立名册与考勤，共 ' + club.length +
      ' 名成员。</p></div></div><div class="section-nav"><button type="button" data-club-tab="events" aria-pressed="' +
      (clubTab === "events") + '">活动与考勤</button><button type="button" data-club-tab="roster" aria-pressed="' +
      (clubTab === "roster") + '">俱乐部名册</button></div>' + (clubTab === "roster" ? roster :
      clubSchedule() + (event ? eventEditor(event) : '') + '<div class="activity-columns">' +
      summaryPanel("club") + eventList("club") + '</div>');
    for (const button of document.querySelectorAll("[data-club-tab]")) button.onclick = () => {
      clubTab = button.dataset.clubTab;
      renderClub();
    };
    if (clubTab === "roster") {
      $("#club-add-member").onclick = () => clubEditor();
      $("#club-batch-members").onclick = addClubNames;
      for (const button of document.querySelectorAll("[data-club-editor]")) button.onclick = () =>
        clubEditor(club.find(person => person.id === button.dataset.clubEditor));
      return;
    }
    for (const button of document.querySelectorAll("[data-club-kind]")) button.onclick = () => {
      const kind = button.dataset.clubKind, date = nextDate(kind,state.activities.schedule[kind]);
      openEvent(eventOnDate(kind,date) || newEvent(kind,date));
    };
    const form = $("#club-schedule");
    form.onsubmit = submit => {
      submit.preventDefault();
      try {
        const schedule = Object.fromEntries(new FormData(form));
        state.activities = validate({...state.activities,schedule});
        commit("活动日历已保存");
      } catch (error) { form.querySelector(".activity-error").textContent = error.message; }
    };
    bindEvents("club",event);
  }

  function clearInactiveViews(active) {
    for (const page of ["guild-attendance","club","matches"]) {
      if (page !== active) $("#" + page + "-content").replaceChildren();
    }
  }

  return {validate,remapGuildIds,recordLineup,renderGuild,renderClub,renderMatches,clearInactiveViews};
})();
