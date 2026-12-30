import { apiRequest, downloadCsv } from './api.js';

export function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const ROLE_LABELS = {
  admin: '系统管理员',
  hr: 'HR 经理',
  manager: '部门主管',
  employee: '普通员工',
};

export const STATUS_META = {
  normal: { label: '正常', cls: 'badge-success', code: '✓', mc: 'mc-normal' },
  late: { label: '迟到', cls: 'badge-warning', code: 'L', mc: 'mc-late' },
  early: { label: '早退', cls: 'badge-warning', code: 'E', mc: 'mc-early' },
  late_early: { label: '迟到/早退', cls: 'badge-warning', code: 'L', mc: 'mc-late_early' },
  missing: { label: '缺卡', cls: 'badge-danger', code: 'M', mc: 'mc-missing' },
  absent: { label: '旷工/未打卡', cls: 'badge-danger', code: 'A', mc: 'mc-absent' },
  leave: { label: '请假', cls: 'badge-info', code: 'V', mc: 'mc-leave' },
  half_day: { label: '半天假', cls: 'badge-info', code: '½', mc: 'mc-half_day' },
  trip: { label: '出差', cls: 'badge-primary', code: 'T', mc: 'mc-trip' },
  weekend: { label: '周末', cls: 'badge-neutral', code: '休', mc: 'mc-weekend' },
  holiday: { label: '节假日', cls: 'badge-neutral', code: '节', mc: 'mc-holiday' },
  future: { label: '-', cls: 'badge-neutral', code: '', mc: 'mc-future' },
};

export const REQ_TYPE_LABELS = {
  leave: '请假申请',
  overtime: '加班申请',
  makeup: '补卡申诉',
  trip: '出差申请',
};

export const REQ_STATUS_META = {
  pending: { label: '审批中', cls: 'badge-warning' },
  approved: { label: '已通过', cls: 'badge-success' },
  rejected: { label: '已驳回', cls: 'badge-danger' },
  cancelled: { label: '已撤销', cls: 'badge-neutral' },
};

export const LEAVE_KEY_LABEL = {
  annual: '年假',
  sick: '病假',
  comp: '调休假',
  personal: '事假',
};

export const EMP_STATUS_META = {
  active: { label: '在职', cls: 'badge-success' },
  probation: { label: '试用期', cls: 'badge-info' },
  resigned: { label: '已离职', cls: 'badge-neutral' },
};

export const SOURCE_LABELS = {
  web: '网页打卡',
  wifi: 'Wi-Fi',
  gps: '定位打卡',
  makeup: '补卡修正',
  device: '考勤机同步',
};

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function monthStr() {
  return todayStr().slice(0, 7);
}

function avatarHtml(name, color, sizeCls = '') {
  const ch = (name || '?').slice(-2);
  return `<span class="avatar ${sizeCls}" style="background:${esc(color || '#334155')}">${esc(ch)}</span>`;
}

function renderTrendSvg(trend) {
  const w = 640;
  const h = 210;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const maxVal = Math.max(1, ...trend.map((d) => d.present + d.leave + d.missing));
  const stepX = innerW / trend.length;
  const barW = Math.min(34, stepX * 0.56);
  
  const bars = trend.map((d, idx) => {
    const cx = padL + idx * stepX + stepX / 2;
    const x = cx - barW / 2;
    const pH = (d.present / maxVal) * innerH;
    const lH = (d.leave / maxVal) * innerH;
    const mH = (d.missing / maxVal) * innerH;
    const yP = padT + innerH - pH;
    const yL = yP - lH;
    const yM = yL - mH;
    const tip = `${d.date} · 出勤${d.present} / 请假${d.leave} / 异常${d.missing}`;
    if (d.dayType !== 'workday' && d.present === 0) {
      return `
        <g>
          <title>${esc(d.date)}（休息日）</title>
          <rect x="${x}" y="${padT + innerH - 6}" width="${barW}" height="6" rx="2" fill="#e2e8f0"/>
          <text x="${cx}" y="${h - 12}" text-anchor="middle" font-size="11.5" fill="#94a3b8">${esc(d.label)}</text>
        </g>
      `;
    }
        return `
      <g>
        <title>${esc(tip)}</title>
        <rect x="${x}" y="${yP}" width="${barW}" height="${pH}" rx="3" fill="#2563eb"/>
        ${lH > 0 ? `<rect x="${x}" y="${yL}" width="${barW}" height="${lH}" fill="#0ea5e9"/>` : ''}
        ${mH > 0 ? `<rect x="${x}" y="${yM}" width="${barW}" height="${mH}" rx="2" fill="#f59e0b"/>` : ''}
        <text x="${cx}" y="${Math.max(12, yM - 5)}" text-anchor="middle" font-size="11" fill="#475569" font-weight="600">${d.present}</text>
        <text x="${cx}" y="${h - 12}" text-anchor="middle" font-size="11.5" fill="#64748b">${esc(d.label)}</text>
      </g>
    `;
  }).join('');
  
  const gridLines = [0, 0.5, 1].map((t) => {
    const y = padT + innerH * (1 - t);
    return `
      <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="${t === 0 ? '' : '3 3'}"/>
      <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#94a3b8">${Math.round(maxVal * t)}</text>
    `;
  }).join('');
  
  return `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;" role="img" aria-label="近7日出勤趋势图">
      ${gridLines}
      ${bars}
    </svg>
  `;
}

// ==================== 1. 工作台总览 ====================
export async function renderDashboard(container, ctx) {
  const data = await apiRequest('/api/dashboard');
  const { stats, myShift, myTodayAtt, myTodayLogs, myBalances, myMonthSummary, trend, deptStats, pendingList } = data;
  const lastLog = myTodayLogs.length ? myTodayLogs[myTodayLogs.length - 1] : null;
  const nextPunchType = lastLog && lastLog.log_type === 'IN' ? 'OUT' : 'IN';
  const myStatus = myTodayAtt ? STATUS_META[myTodayAtt.status] : null;
  const isPrivileged = ['admin', 'hr', 'manager'].includes(ctx.user.role);
  
  container.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label"><span>今日出勤率</span><span class="badge badge-primary">实时</span></div>
        <div class="kpi-value tabular">${stats.attendRate}%</div>
        <div class="kpi-foot">在岗 ${stats.presentTotal} / 应到 ${stats.totalActive} 人（含试用期 ${stats.probationCount}）</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>今日异常（迟到 / 缺卡）</span><span class="badge ${stats.lateCount + stats.missingCount > 0 ? 'badge-warning' : 'badge-success'}">${stats.lateCount + stats.missingCount}</span></div>
        <div class="kpi-value tabular">${stats.lateCount} <span class="text-sm muted" style="font-weight:400">/ ${stats.missingCount}</span></div>
        <div class="kpi-foot">请假 ${stats.leaveCount} 人 · 出差 ${stats.tripCount} 人</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>待我审批</span><span class="badge ${pendingList.length > 0 ? 'badge-danger' : 'badge-neutral'}">OA 流</span></div>
        <div class="kpi-value tabular">${pendingList.length}</div>
        <div class="kpi-foot"><button class="btn-link" data-nav="approvals">进入审批中心处理 →</button></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>本月个人工时</span><span class="badge badge-info">个人</span></div>
        <div class="kpi-value tabular">${Number(myMonthSummary.total_hours || 0).toFixed(1)}h</div>
        <div class="kpi-foot">出勤 ${myMonthSummary.present_days} 天 · 加班 ${(myMonthSummary.total_ot_min / 60).toFixed(1)}h</div>
      </div>
    </div>

    <div class="grid-2-1">
      <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">近 7 日出勤趋势</div>
            <div class="card-sub">堆叠展示实出勤、请假与缺卡异常人次（数据参考 Frappe HR Auto Attendance）</div>
          </div>
          <div class="legend-row" style="margin:0;">
            <span class="legend-item"><span class="shift-dot" style="background:#2563eb"></span>出勤</span>
            <span class="legend-item"><span class="shift-dot" style="background:#0ea5e9"></span>请假</span>
            <span class="legend-item"><span class="shift-dot" style="background:#f59e0b"></span>缺卡</span>
          </div>
        </div>
        ${renderTrendSvg(trend)}
      </section>
      
      <section class="card checkin-widget">
        <div>
          <div class="card-header" style="margin-bottom:8px;">
            <div>
              <div class="card-title">快捷打卡</div>
              <div class="card-sub">${esc(myShift?.name || '默认班次')} · ${esc(myShift?.start_time || '09:00')} - ${esc(myShift?.end_time || '18:00')}</div>
            </div>
            ${myStatus ? `<span class="badge ${myStatus.cls}">${esc(myStatus.label)}</span>` : '<span class="badge badge-neutral">未打卡</span>'}
          </div>
          <div id="live-clock" class="clock-display tabular">--:--:--</div>
          <div class="clock-meta">${esc(data.today)} · 总部大楼 Wi-Fi（已验证）</div>
        </div>
        
        <div class="punch-times">
          <div>
            <div class="label">今日上班签到 (IN)</div>
            <div class="time tabular">${esc(myTodayAtt?.first_in || '--:--')}</div>
          </div>
          <div>
            <div class="label">今日下班签退 (OUT)</div>
            <div class="time tabular">${esc(myTodayAtt?.last_out || '--:--')}</div>
          </div>
        </div>
        
        <div style="display:flex;gap:8px;">
          <button id="btn-punch-now" class="btn ${nextPunchType === 'IN' ? 'btn-primary' : 'btn-success'} btn-block">
            ${nextPunchType === 'IN' ? '上班签到 (IN)' : '下班签退 (OUT)'}
          </button>
          <button class="btn btn-secondary" data-open-request="makeup">补卡</button>
        </div>
      </section>
    </div>
    
    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">待我审批单据</div>
            <div class="card-sub">${isPrivileged ? '支持主管审批与 HR 二级复核联动' : '您提交的审批单将在主管处流转'}</div>
          </div>
          <button class="btn-link" data-nav="approvals">查看全部</button>
        </div>
        ${pendingList.length === 0 ? `<div class="empty-state">当前没有待处理审批 🎉</div>` : `
          <div class="simple-list">
            ${pendingList.map((r) => `
              <div class="simple-list-item">
                <div class="person-cell" style="min-width:0;">
                  ${avatarHtml(r.emp_name, r.avatar_color, 'avatar-sm')}
                  <div style="min-width:0;">
                    <div class="name">${esc(r.emp_name)} · <span class="badge badge-info">${esc(REQ_TYPE_LABELS[r.req_type])}</span></div>
                    <div class="sub">${esc(r.sub_type)} · ${esc(r.start_date)}${r.days ? `（${r.days}天）` : r.hours ? `（${r.hours}h）` : r.punch_time ? `（${esc(r.punch_time)}）` : ''}</div>
                  </div>
                </div>
                <div style="display:flex;gap:6px;flex-shrink:0;">
                  <button class="btn btn-success btn-sm" data-quick-approve="${r.id}">同意</button>
                  <button class="btn btn-danger-outline btn-sm" data-quick-reject="${r.id}">驳回</button>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </section>
      
      <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">各部门今日出勤率</div>
            <div class="card-sub">实时汇总在岗、迟到及请假情况</div>
          </div>
          <button class="btn-link" data-nav="reports">月度报表</button>
        </div>
        ${deptStats.map((d) => {
          const pct = d.total > 0 ? Math.round((d.present / d.total) * 100) : 0;
          return `
            <div class="dept-bar-row">
              <div class="dept-bar-head">
                <strong>${esc(d.name)}</strong>
                <span class="tabular secondary">${d.present}/${d.total} 人（${pct}%）${d.late ? ` · <span style="color:#b45309">迟到${d.late}</span>` : ''}${d.on_leave ? ` · <span style="color:#0284c7">请假${d.on_leave}</span>` : ''}</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:${pct >= 90 ? '#059669' : pct >= 70 ? '#2563eb' : '#d97706'}"></div></div>
            </div>
          `;
        }).join('')}
      </section>
    </div>
    
    <section class="card">
      <div class="card-header">
        <div>
          <div class="card-title">我的假期余额账本（${new Date().getFullYear()} 年度）</div>
          <div class="card-sub">提交请假时自动冻结额度，审批通过后正式扣减，驳回/撤销即时释放</div>
        </div>
        <button class="btn btn-secondary btn-sm" data-open-request="leave">+ 申请请假</button>
      </div>
      <div class="grid-3" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));">
        ${myBalances.map((b) => {
          const remain = Number((b.total_days - b.used_days - b.pending_days).toFixed(2));
          return `
            <div class="balance-card">
              <div class="bal-type">${esc(LEAVE_KEY_LABEL[b.leave_type] || b.leave_type)}</div>
              <div class="bal-num tabular">${remain} <span class="text-xs muted" style="font-weight:400">天可用</span></div>
              <div class="bal-meta tabular">总额 ${b.total_days} · 已用 ${b.used_days} · 审批中 ${b.pending_days}</div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;  
  
  // 启动实时时钟
  const updateClock = () => {
    const el = document.getElementById('live-clock');
    if (!el) return;
    const n = new Date();
    el.textContent = `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}:${String(n.getSeconds()).padStart(2, '0')}`;
  };
  updateClock();
  if (ctx.clockTimer) clearInterval(ctx.clockTimer);
  ctx.clockTimer = setInterval(updateClock, 1000);
  
  container.querySelector('#btn-punch-now')?.addEventListener('click', async () => {
    try {
      const res = await apiRequest('/api/attendance/checkin', {
        method: 'POST',
        body: { log_type: nextPunchType, source: 'web', location: '总部大楼 Wi-Fi' },
      });
      ctx.toast(`${res.log_type === 'IN' ? '上班签到' : '下班签退'}成功（${res.log_time}）`, 'success');
      ctx.refresh();
    } catch (e) {
      ctx.toast(e.message, 'error');
    }
  });
  
  container.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.navigate(btn.dataset.nav));
  });
  container.querySelectorAll('[data-open-request]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.openRequestModal(btn.dataset.openRequest));
  });
  container.querySelectorAll('[data-quick-approve]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiRequest(`/api/requests/${btn.dataset.quickApprove}/approve`, { method: 'POST', body: {} });
        ctx.toast('已同意并自动联动考勤/余额', 'success');
        ctx.refresh();
      } catch (e) { ctx.toast(e.message, 'error'); }
    });
  });  
  container.querySelectorAll('[data-quick-reject]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiRequest(`/api/requests/${btn.dataset.quickReject}/reject`, { method: 'POST', body: { comment: '工作台快捷驳回' } });
        ctx.toast('已驳回申请', 'success');
        ctx.refresh();
      } catch (e) { ctx.toast(e.message, 'error'); }
    });
  });
}

// ==================== 2. 组织与员工档案 ====================
export async function renderEmployees(container, ctx) {
  const [deptsData, shiftsData] = await Promise.all([
    apiRequest('/api/departments'),
    apiRequest('/api/shifts'),
  ]);
  const state = ctx.viewState.employees || (ctx.viewState.employees = { deptId: '', status: '', q: '' });
  const params = new URLSearchParams();
  if (state.deptId) params.set('dept_id', state.deptId);
  if (state.status) params.set('status', state.status);
  if (state.q) params.set('q', state.q);
  const { employees } = await apiRequest(`/api/employees?${params.toString()}`);
  const canManage = ['admin', 'hr'].includes(ctx.user.role);
  const totalCount = deptsData.departments.reduce((s, d) => s + (d.member_count || 0), 0);
  
  container.innerHTML = `
    <div class="org-layout">
      <aside class="card" style="padding:14px;">
        <div class="card-title" style="padding:2px 6px 10px;">组织部门架构</div>
        <div class="dept-list">
          <button class="dept-item ${!state.deptId ? 'active' : ''}" data-dept="">
            <span>全部部门</span>
            <span class="dept-count">${totalCount}</span>
          </button>
          ${deptsData.departments.map((d) => `
            <button class="dept-item ${String(state.deptId) === String(d.id) ? 'active' : ''}" data-dept="${d.id}">
              <span>${esc(d.name)}</span>
              <span class="dept-count">${d.member_count}</span>
            </button>
          `).join('')}
        </div>
      </aside>

      <section class="card">
        <div class="toolbar">
          <div class="toolbar-group">
            <input id="emp-search" class="input" type="text" placeholder="搜索姓名 / 工号 / 职位..." value="${esc(state.q)}" style="width:220px;" />
            <select id="emp-status" class="select">
              <option value="">全部状态</option>
              <option value="active" ${state.status === 'active' ? 'selected' : ''}>在职</option>
              <option value="probation" ${state.status === 'probation' ? 'selected' : ''}>试用期</option>
              <option value="resigned" ${state.status === 'resigned' ? 'selected' : ''}>已离职</option>
            </select>
          </div>
          ${canManage ? `<button id="btn-add-emp" class="btn btn-primary btn-sm">+ 办理入职</button>` : ''}
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>员工</th>
                <th>部门 / 职位</th>
                <th>角色</th>
                <th>默认班次</th>
                <th>直属主管</th>
                <th>状态</th>
                <th>入职日期</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              ${employees.length === 0 ? `<tr><td colspan="8" class="empty-state">暂无符合条件的员工</td></tr>` : employees.map((e) => {
                const st = EMP_STATUS_META[e.status] || EMP_STATUS_META.active;
                return `
                  <tr>
                    <td>
                      <div class="person-cell">
                        ${avatarHtml(e.name, e.avatar_color, 'avatar-sm')}
                        <div>
                          <div class="name">${esc(e.name)}</div>
                          <div class="sub tabular">${esc(e.emp_no)}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div>${esc(e.dept_name || '-')}</div>
                      <div class="text-xs muted">${esc(e.position)}</div>
                    </td>
                    <td><span class="badge badge-neutral">${esc(ROLE_LABELS[e.role] || e.role)}</span></td>
                    <td class="text-xs">${esc(e.shift_name || '-')}</td>
                    <td class="text-xs">${esc(e.manager_name || '-')}</td>
                    <td><span class="badge ${st.cls}">${st.label}</span></td>
                    <td class="text-xs tabular">${esc(e.hire_date)}</td>
                    <td><button class="btn-link" data-emp-detail="${e.id}">档案详情</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;

  container.querySelectorAll('[data-dept]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.deptId = btn.dataset.dept;
      ctx.refresh();
    });
  });
  
  const searchEl = container.querySelector('#emp-search');
  searchEl?.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      state.q = searchEl.value.trim();
      ctx.refresh();
    }
  });
  container.querySelector('#emp-status')?.addEventListener('change', (ev) => {
    state.status = ev.target.value;
    ctx.refresh();
  });

  container.querySelector('#btn-add-emp')?.addEventListener('click', () => {
    const deptOpts = deptsData.departments.map((d) => `<option value="${d.id}">${esc(d.name)}</option>`).join('');
    const shiftOpts = shiftsData.shifts.map((s) => `<option value="${s.id}">${esc(s.name)}（${s.start_time}-${s.end_time}）</option>`).join('');
    const mgrOpts = `<option value="">无（顶层汇报）</option>` + employees.filter((x) => x.status !== 'resigned').map((x) => `<option value="${x.id}">${esc(x.name)}（${esc(x.position)}）</option>`).join('');
    ctx.openModal('办理新员工入职', `
      <form id="form-new-emp" class="form-stack">
        <div class="form-grid">
          <div class="field"><label>姓名 *</label><input name="name" required placeholder="例如：陈子墨" /></div>
          <div class="field"><label>企业邮箱 *</label><input name="email" type="email" required placeholder="chenzm@yunfan.cn" /></div>
          <div class="field"><label>所属部门 *</label><select name="dept_id">${deptOpts}</select></div>
          <div class="field"><label>职位 *</label><input name="position" required placeholder="例如：数据分析师" /></div>
          <div class="field"><label>系统角色</label><select name="role"><option value="employee">普通员工</option><option value="manager">部门主管</option><option value="hr">HR 经理</option></select></div>
          <div class="field"><label>默认班次</label><select name="shift_id">${shiftOpts}</select></div>
          <div class="field"><label>直属主管</label><select name="manager_id">${mgrOpts}</select></div>
          <div class="field"><label>入职日期</label><input name="hire_date" type="date" value="${todayStr()}" /></div>
        </div>
        <div class="field"><label>联系电话</label><input name="phone" placeholder="138xxxxxxxx" /></div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-close-modal>取消</button>
          <button type="submit" class="btn btn-primary">确认入职</button>
        </div>
      </form>
    `, (modal) => {
      modal.querySelector('#form-new-emp').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = Object.fromEntries(new FormData(ev.target).entries());
        try {
          const res = await apiRequest('/api/employees', { method: 'POST', body: fd });
          ctx.toast(`入职办理成功，工号：${res.emp_no}（初始密码 123456）`, 'success');
          ctx.closeModal();
          ctx.refresh();
        } catch (err) { ctx.toast(err.message, 'error'); }
      });
    });
  });

  container.querySelectorAll('[data-emp-detail]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const detail = await apiRequest(`/api/employees/${btn.dataset.empDetail}`);
      const e = detail.employee;
      const st = EMP_STATUS_META[e.status] || EMP_STATUS_META.active;
      ctx.openDrawer(`员工档案 · ${e.name}`, `
        <div style="display:flex;align-items:center;gap:14px;padding-bottom:16px;border-bottom:1px solid var(--border);margin-bottom:16px;">
          ${avatarHtml(e.name, e.avatar_color, 'avatar-lg')}
          <div>
            <div style="font-size:17px;font-weight:600;">${esc(e.name)} <span class="badge ${st.cls}">${st.label}</span></div>
            <div class="text-sm muted">${esc(e.emp_no)} · ${esc(e.dept_name || '-')} · ${esc(e.position)}</div>
          </div>
        </div>
        <div class="form-grid" style="margin-bottom:18px;font-size:13px;">
          <div><span class="muted">邮箱：</span>${esc(e.email)}</div>
          <div><span class="muted">手机：</span>${esc(e.phone || '-')}</div>
          <div><span class="muted">班次：</span>${esc(e.shift_name || '-')}</div>
          <div><span class="muted">主管：</span>${esc(e.manager_name || '-')}</div>
          <div><span class="muted">入职：</span>${esc(e.hire_date)}</div>
          <div><span class="muted">考勤机 ID：</span>${esc(e.device_user_id || '-')}</div>
        </div>
        ${canManage && e.status !== 'resigned' ? `
          <div style="display:flex;gap:8px;margin-bottom:18px;">
            ${e.status === 'probation' ? `<button id="drw-confirm" class="btn btn-success btn-sm">办理转正</button>` : ''}
            ${e.id !== ctx.user.id ? `<button id="drw-resign" class="btn btn-danger-outline btn-sm">办理离职</button>` : ''}
          </div>
        ` : ''}
        ${detail.balances.length ? `
          <div style="margin-bottom:18px;">
            <div class="card-title" style="margin-bottom:8px;">年度假期余额</div>
            <div class="grid-2" style="margin:0;">
              ${detail.balances.map((b) => `
                <div class="balance-card">
                  <div class="bal-type">${esc(LEAVE_KEY_LABEL[b.leave_type])}</div>
                  <div class="bal-num tabular" style="font-size:18px;">${Number((b.total_days - b.used_days - b.pending_days).toFixed(2))} 天</div>
                  <div class="bal-meta">总 ${b.total_days} / 已用 ${b.used_days} / 冻结 ${b.pending_days}</div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
        <div>
          <div class="card-title" style="margin-bottom:6px;">人事异动履历</div>
          ${detail.lifecycle.length === 0 ? '<div class="muted text-xs">暂无可见异动记录</div>' : `
            <div class="timeline">
              ${detail.lifecycle.map((l) => `
                <div class="timeline-item ${l.action === 'confirm' ? 'approve' : l.action === 'resign' ? 'reject' : ''}">
                  <div class="timeline-title">${esc(l.summary)}</div>
                  <div class="timeline-meta">${esc(l.effective_date)} · 操作人：${esc(l.operator_name)}</div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      `, (drawer) => {
        drawer.querySelector('#drw-confirm')?.addEventListener('click', async () => {
          try {
            await apiRequest(`/api/employees/${e.id}/lifecycle`, { method: 'POST', body: { action: 'confirm' } });
            ctx.toast('转正办理成功', 'success');
            ctx.closeDrawer();
            ctx.refresh();
          } catch (err) { ctx.toast(err.message, 'error'); }
        });
        drawer.querySelector('#drw-resign')?.addEventListener('click', async () => {
          try {
            await apiRequest(`/api/employees/${e.id}/lifecycle`, { method: 'POST', body: { action: 'resign' } });
            ctx.toast('已办理离职并停用账号', 'success');
            ctx.closeDrawer();
            ctx.refresh();
          } catch (err) { ctx.toast(err.message, 'error'); }
        });
      });
    });
  });
}

// ==================== 3. 考勤打卡记录 ====================
export async function renderAttendance(container, ctx) {
  const state = ctx.viewState.attendance || (ctx.viewState.attendance = {
    tab: 'records',
    start: todayStr(),
    end: todayStr(),
    status: '',
    logDate: todayStr(),
  });
  const canSync = ['admin', 'hr'].includes(ctx.user.role);
  
  container.innerHTML = `
    <div class="card">
      <div class="tabs">
        <button class="tab-btn ${state.tab === 'records' ? 'active' : ''}" data-tab="records">每日考勤结果</button>
        <button class="tab-btn ${state.tab === 'logs' ? 'active' : ''}" data-tab="logs">原始打卡流水</button>
      </div>
      <div id="att-tab-body"></div>
    </div>
  `;
  
  container.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      ctx.refresh();
    });
  });
  
  const body = container.querySelector('#att-tab-body');
  if (state.tab === 'records') {
    const params = new URLSearchParams({ start: state.start, end: state.end });
    if (state.status) params.set('status', state.status);
    const { records } = await apiRequest(`/api/attendance/records?${params.toString()}`);

    body.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <input id="att-start" class="input" type="date" value="${esc(state.start)}" />
          <span class="muted">至</span>
          <input id="att-end" class="input" type="date" value="${esc(state.end)}" />
          <select id="att-status" class="select">
            <option value="">全部状态</option>
            <option value="normal" ${state.status === 'normal' ? 'selected' : ''}>正常</option>
            <option value="late" ${state.status === 'late' ? 'selected' : ''}>迟到</option>
            <option value="early" ${state.status === 'early' ? 'selected' : ''}>早退</option>
            <option value="missing" ${state.status === 'missing' ? 'selected' : ''}>缺卡</option>
            <option value="leave" ${state.status === 'leave' ? 'selected' : ''}>请假</option>
            <option value="half_day" ${state.status === 'half_day' ? 'selected' : ''}>半天假</option>
            <option value="trip" ${state.status === 'trip' ? 'selected' : ''}>出差</option>
          </select>
          <button id="att-apply" class="btn btn-secondary btn-sm">查询</button>
        </div>
        <div class="toolbar-group">
          ${canSync ? `<button id="btn-sync-device" class="btn btn-secondary btn-sm">同步考勤机设备</button>` : ''}
          <button id="btn-att-checkin" class="btn btn-primary btn-sm">立即打卡</button>
        </div>
      </div>
      
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>日期</th>
              <th>员工</th>
              <th>班次</th>
              <th>签到 (IN)</th>
              <th>签退 (OUT)</th>
              <th>工时</th>
              <th>迟到 / 早退</th>
              <th>加班</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            ${records.length === 0 ? `<tr><td colspan="10" class="empty-state">所选范围内暂无考勤记录</td></tr>` : records.map((r) => {
              const st = STATUS_META[r.status] || STATUS_META.normal;
              const needMakeup = ['missing', 'late', 'early', 'absent'].includes(r.status) && r.emp_id === ctx.user.id;
              return `
                <tr>
                  <td class="tabular text-xs">${esc(r.date)}</td>
                  <td>
                    <div class="person-cell">
                      ${avatarHtml(r.emp_name, r.avatar_color, 'avatar-sm')}
                      <div>
                        <div class="name">${esc(r.emp_name)}</div>
                        <div class="sub">${esc(r.dept_name || '-')}</div>
                      </div>
                    </div>
                  </td>
                  <td class="text-xs">${esc(r.shift_name || '-')}</td>
                  <td class="tabular">${esc(r.first_in || '--:--')}</td>
                  <td class="tabular">${esc(r.last_out || '--:--')}</td>
                  <td class="tabular">${r.work_hours ? `${r.work_hours}h` : '-'}</td>
                  <td class="tabular text-xs">${r.late_min || r.early_min ? `迟${r.late_min}分 / 早${r.early_min}分` : '-'}</td>
                  <td class="tabular text-xs">${r.overtime_min ? `${(r.overtime_min / 60).toFixed(1)}h` : '-'}</td>
                  <td>
                    <span class="badge ${st.cls}">${esc(st.label)}${r.leave_type ? `·${esc(r.leave_type)}` : ''}</span>
                    ${r.half_day_status ? `<div class="text-xs muted">另半天:${r.half_day_status === 'present' ? '到岗' : '缺勤'}</div>` : ''}
                  </td>
                  <td>${needMakeup ? `<button class="btn-link" data-makeup-date="${esc(r.date)}">申诉补卡</button>` : '<span class="muted text-xs">-</span>'}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    body.querySelector('#att-apply')?.addEventListener('click', () => {
      state.start = body.querySelector('#att-start').value;
      state.end = body.querySelector('#att-end').value;
      state.status = body.querySelector('#att-status').value;
      ctx.refresh();
    });
    body.querySelector('#btn-att-checkin')?.addEventListener('click', async () => {
      try {
        const res = await apiRequest('/api/attendance/checkin', { method: 'POST', body: { source: 'web', location: '总部大楼 Wi-Fi' } });
        ctx.toast(`打卡成功：${res.log_type} ${res.log_time}`, 'success');
        ctx.refresh();
      } catch (e) { ctx.toast(e.message, 'error'); }
    });
    body.querySelector('#btn-sync-device')?.addEventListener('click', async () => {
      try {
        const res = await apiRequest('/api/attendance/sync-device', { method: 'POST' });
        ctx.toast(`已从 ${res.device} 增量同步 ${res.synced} 条签到流水`, 'success');
        ctx.refresh();
      } catch (e) { ctx.toast(e.message, 'error'); }
    });
    body.querySelectorAll('[data-makeup-date]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.openRequestModal('makeup', { date: btn.dataset.makeupDate }));
    });
  } else {
    const { logs } = await apiRequest(`/api/attendance/logs?date=${state.logDate}`);
    body.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <input id="log-date" class="input" type="date" value="${esc(state.logDate)}" />
          <button id="log-apply" class="btn btn-secondary btn-sm">查询</button>
        </div>
        <div class="text-xs muted">支持网页、Wi-Fi、GPS、补卡修正与生物识别考勤机（ZKTeco 协议模拟）</div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>时间</th>
              <th>员工</th>
              <th>部门</th>
              <th>类型</th>
              <th>来源</th>
              <th>地点 / 设备</th>
              <th>备注</th>
            </tr>
          </thead>
          <tbody>
            ${logs.length === 0 ? `<tr><td colspan="7" class="empty-state">当日暂无原始打卡流水</td></tr>` : logs.map((l) => `
              <tr>
                <td class="tabular"><strong>${esc(l.log_time)}</strong></td>
                <td>${esc(l.emp_name)} <span class="text-xs muted">${esc(l.emp_no)}</span></td>
                <td class="text-xs">${esc(l.dept_name || '-')}</td>
                <td><span class="badge ${l.log_type === 'IN' ? 'badge-primary' : 'badge-success'}">${l.log_type === 'IN' ? '签到 IN' : '签退 OUT'}</span></td>
                <td class="text-xs">${esc(SOURCE_LABELS[l.source] || l.source)}</td>
                <td class="text-xs">${esc(l.location)}${l.device_id ? ` (${esc(l.device_id)})` : ''}</td>
                <td class="text-xs muted">${esc(l.note || '-')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    body.querySelector('#log-apply')?.addEventListener('click', () => {
      state.logDate = body.querySelector('#log-date').value;
      ctx.refresh();
    });
  }
}

// ==================== 4. 班次与排班日历 ====================
export async function renderShifts(container, ctx) {
  const [{ shifts, assignments, holidays }, { employees }] = await Promise.all([
    apiRequest('/api/shifts'),
    apiRequest('/api/employees?status=active'),
  ]);
  const canManage = ['admin', 'hr'].includes(ctx.user.role);
  const canAssign = ['admin', 'hr', 'manager'].includes(ctx.user.role);

    container.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;flex-wrap:wrap;gap:10px;">
      <div class="text-sm secondary">参考 Frappe HR <code>Shift Type</code> 模型：支持弹性宽限、午休自动扣减与临时排班覆盖默认班次。</div>
      <div style="display:flex;gap:8px;">
        ${canAssign ? `<button id="btn-assign-shift" class="btn btn-secondary btn-sm">+ 临时排班</button>` : ''}
        ${canManage ? `<button id="btn-add-shift" class="btn btn-primary btn-sm">+ 新增班次</button>` : ''}
      </div>
    </div>
    
    <div class="grid-3" style="margin-bottom:18px;">
      ${shifts.map((s) => `
        <div class="shift-card">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <div style="display:flex;align-items:center;gap:7px;">
              <span class="shift-dot" style="background:${esc(s.color)}"></span>
              <strong>${esc(s.name)}</strong>
            </div>
            <span class="badge badge-neutral">${esc(s.code)}${s.is_default ? ' · 默认' : ''}</span>
          </div>
          <div class="tabular" style="font-size:20px;font-weight:700;">${esc(s.start_time)} – ${esc(s.end_time)}</div>
          <div class="text-xs muted">午休：${esc(s.lunch_start)} - ${esc(s.lunch_end)}（${s.deduct_lunch ? '自动扣减' : '不扣减'}）</div>
          <div class="text-xs secondary">迟到宽限 ${s.late_grace_min} 分钟 · 早退宽限 ${s.early_grace_min} 分钟 · 加班起算 ${s.overtime_after_min} 分钟</div>
          <div class="text-xs muted">当前默认使用：${s.emp_count} 人</div>
        </div>
      `).join('')}
    </div>

        <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">临时排班指派记录</div>
            <div class="card-sub">生效期间优先覆盖员工默认班次</div>
          </div>
        </div>
        ${assignments.length === 0 ? `<div class="empty-state">暂无临时排班记录</div>` : `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>员工</th><th>班次</th><th>生效区间</th><th>备注</th></tr></thead>
              <tbody>
                ${assignments.map((a) => `
                  <tr>
                    <td><strong>${esc(a.emp_name)}</strong> <span class="text-xs muted">${esc(a.dept_name || '')}</span></td>
                    <td><span class="shift-dot" style="background:${esc(a.shift_color)}"></span> ${esc(a.shift_name)}</td>
                    <td class="tabular text-xs">${esc(a.start_date)} ~ ${esc(a.end_date || a.start_date)}</td>
                    <td class="text-xs muted">${esc(a.note || '-')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </section>

            <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">法定节假日与调休配置</div>
            <div class="card-sub">请假与月度应出勤天数计算自动排除节假日</div>
          </div>
          ${canManage ? `<button id="btn-add-holiday" class="btn btn-secondary btn-sm">+ 添加日期</button>` : ''}
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>日期</th><th>名称</th><th>类型</th></tr></thead>
            <tbody>
              ${holidays.map((h) => `
                <tr>
                  <td class="tabular text-xs">${esc(h.date)}</td>
                  <td>${esc(h.name)}</td>
                  <td><span class="badge ${h.type === 'holiday' ? 'badge-info' : 'badge-warning'}">${h.type === 'holiday' ? '法定休假' : '调休补班'}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;

    container.querySelector('#btn-add-shift')?.addEventListener('click', () => {
    ctx.openModal('新增考勤班次', `
      <form id="form-shift" class="form-stack">
        <div class="form-grid">
          <div class="field"><label>班次名称 *</label><input name="name" required placeholder="例如：核心研发班" /></div>
          <div class="field"><label>班次编码 *</label><input name="code" required placeholder="CORE" /></div>
          <div class="field"><label>上班时间 *</label><input name="start_time" type="time" value="10:00" required /></div>
          <div class="field"><label>下班时间 *</label><input name="end_time" type="time" value="19:00" required /></div>
          <div class="field"><label>午休开始</label><input name="lunch_start" type="time" value="12:00" /></div>
          <div class="field"><label>午休结束</label><input name="lunch_end" type="time" value="13:00" /></div>
          <div class="field"><label>迟到宽限(分)</label><input name="late_grace_min" type="number" value="10" /></div>
          <div class="field"><label>早退宽限(分)</label><input name="early_grace_min" type="number" value="5" /></div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-close-modal>取消</button>
          <button type="submit" class="btn btn-primary">保存班次</button>
        </div>
      </form>
    `, (modal) => {
      modal.querySelector('#form-shift').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        try {
          await apiRequest('/api/shifts', { method: 'POST', body: Object.fromEntries(new FormData(ev.target).entries()) });
          ctx.toast('新增班次成功', 'success');
          ctx.closeModal();
          ctx.refresh();
        } catch (e) { ctx.toast(e.message, 'error'); }
      });
    });
  });

    container.querySelector('#btn-assign-shift')?.addEventListener('click', () => {
    const empOpts = employees.map((e) => `<option value="${e.id}">${esc(e.name)}（${esc(e.dept_name || '')}）</option>`).join('');
    const shiftOpts = shifts.map((s) => `<option value="${s.id}">${esc(s.name)}（${s.start_time}-${s.end_time}）</option>`).join('');
    ctx.openModal('指派临时排班', `
      <form id="form-assign" class="form-stack">
        <div class="field"><label>选择员工 *</label><select name="emp_id">${empOpts}</select></div>
        <div class="field"><label>目标班次 *</label><select name="shift_id">${shiftOpts}</select></div>
        <div class="form-grid">
          <div class="field"><label>开始日期 *</label><input name="start_date" type="date" value="${todayStr()}" required /></div>
          <div class="field"><label>结束日期 *</label><input name="end_date" type="date" value="${todayStr()}" required /></div>
        </div>
        <div class="field"><label>说明备注</label><input name="note" placeholder="例如：版本值守 / 轮班调整" /></div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-close-modal>取消</button>
          <button type="submit" class="btn btn-primary">保存并重算考勤</button>
        </div>
      </form>
    `, (modal) => {
      modal.querySelector('#form-assign').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        try {
          await apiRequest('/api/shift-assignments', { method: 'POST', body: Object.fromEntries(new FormData(ev.target).entries()) });
          ctx.toast('排班指派成功，关联考勤已重新计算', 'success');
          ctx.closeModal();
          ctx.refresh();
        } catch (e) { ctx.toast(e.message, 'error'); }
      });
    });
  });

    container.querySelector('#btn-add-holiday')?.addEventListener('click', () => {
    ctx.openModal('添加节假日 / 调休', `
      <form id="form-hol" class="form-stack">
        <div class="field"><label>日期 *</label><input name="date" type="date" required /></div>
        <div class="field"><label>名称 *</label><input name="name" required placeholder="例如：春节放假" /></div>
        <div class="field"><label>类型 *</label><select name="type"><option value="holiday">法定休假</option><option value="workday_swap">调休补班</option></select></div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-close-modal>取消</button>
          <button type="submit" class="btn btn-primary">保存</button>
        </div>
      </form>
    `, (modal) => {
      modal.querySelector('#form-hol').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        try {
          await apiRequest('/api/holidays', { method: 'POST', body: Object.fromEntries(new FormData(ev.target).entries()) });
          ctx.toast('节假日配置已更新', 'success');
          ctx.closeModal();
          ctx.refresh();
        } catch (e) { ctx.toast(e.message, 'error'); }
      });
    });
  });
}

// ==================== 5. 请假 / 加班 / 补卡 / 出差 ====================
export async function renderRequests(container, ctx) {
  const state = ctx.viewState.requests || (ctx.viewState.requests = { type: '' });
  const params = new URLSearchParams({ scope: 'mine' });
  if (state.type) params.set('type', state.type);
  const [{ requests }, { balances }] = await Promise.all([
    apiRequest(`/api/requests?${params.toString()}`),
    apiRequest(`/api/leave-balances?emp_id=${ctx.user.id}`),
  ]);
  
  container.innerHTML = `
    <div class="grid-3" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));margin-bottom:16px;">
      ${balances.map((b) => `
        <div class="balance-card" style="background:var(--bg-card);">
          <div class="bal-type">${esc(LEAVE_KEY_LABEL[b.leave_type])}</div>
          <div class="bal-num tabular">${Number((b.total_days - b.used_days - b.pending_days).toFixed(2))} <span class="text-xs muted" style="font-weight:400">天可用</span></div>
          <div class="bal-meta tabular">总额 ${b.total_days} · 已用 ${b.used_days} · 审批中 ${b.pending_days}</div>
        </div>
      `).join('')}
    </div>

        <div class="card">
      <div class="toolbar">
        <div class="toolbar-group">
          <select id="req-type-filter" class="select">
            <option value="">全部类型</option>
            <option value="leave" ${state.type === 'leave' ? 'selected' : ''}>请假</option>
            <option value="overtime" ${state.type === 'overtime' ? 'selected' : ''}>加班</option>
            <option value="makeup" ${state.type === 'makeup' ? 'selected' : ''}>补卡</option>
            <option value="trip" ${state.type === 'trip' ? 'selected' : ''}>出差</option>
          </select>
        </div>
        <div class="toolbar-group">
          <button class="btn btn-secondary btn-sm" data-new-req="makeup">补卡申诉</button>
          <button class="btn btn-secondary btn-sm" data-new-req="overtime">申请加班</button>
          <button class="btn btn-secondary btn-sm" data-new-req="trip">申请出差</button>
          <button class="btn btn-primary btn-sm" data-new-req="leave">+ 申请请假</button>
        </div>
      </div>
      
      ${requests.length === 0 ? `<div class="empty-state">暂无申请记录</div>` : requests.map((r) => renderRequestCard(r, ctx, { showActions: false, allowCancel: true })).join('')}
    </div>
  `;
  
  container.querySelector('#req-type-filter')?.addEventListener('change', (ev) => {
    state.type = ev.target.value;
    ctx.refresh();
  });
  container.querySelectorAll('[data-new-req]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.openRequestModal(btn.dataset.newReq));
  });
  bindRequestCardEvents(container, ctx);
}

// ==================== 6. BPM 审批中心 ====================
export async function renderApprovals(container, ctx) {
  const state = ctx.viewState.approvals || (ctx.viewState.approvals = { scope: 'pending' });
  const { requests } = await apiRequest(`/api/requests?scope=${state.scope}`);
  
  container.innerHTML = `
    <div class="card">
      <div class="tabs">
        <button class="tab-btn ${state.scope === 'pending' ? 'active' : ''}" data-scope="pending">待我审批</button>
        <button class="tab-btn ${state.scope === 'handled' ? 'active' : ''}" data-scope="handled">我已审批</button>
        <button class="tab-btn ${state.scope === 'all' ? 'active' : ''}" data-scope="all">全部单据</button>
      </div>
      ${requests.length === 0 ? `<div class="empty-state">${state.scope === 'pending' ? '当前没有待您审批的单据 🎉' : '暂无相关审批记录'}</div>` :
        requests.map((r) => renderRequestCard(r, ctx, { showActions: state.scope === 'pending', allowCancel: false })).join('')}
    </div>
  `;
  
  container.querySelectorAll('[data-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.scope = btn.dataset.scope;
      ctx.refresh();
    });
  });
  bindRequestCardEvents(container, ctx);
}

function renderRequestCard(r, ctx, { showActions, allowCancel }) {
  const st = REQ_STATUS_META[r.status] || REQ_STATUS_META.pending;
  const detailText = r.req_type === 'leave'
    ? `${r.start_date}${r.end_date !== r.start_date ? ` ~ ${r.end_date}` : ''}（${r.days} 天${r.start_half !== 'full' ? ` · ${r.start_half === 'am' ? '上午' : '下午'}` : ''}）`
    : r.req_type === 'overtime'
      ? `${r.start_date} · ${r.hours} 小时${r.convert_to_comp ? '（转调休）' : '（计加班）'}`
      : r.req_type === 'makeup'
        ? `${r.start_date} · ${r.punch_type === 'IN' ? '上班卡' : '下班卡'} ${r.punch_time}`
        : `${r.start_date} ~ ${r.end_date}（${r.days} 天）`;
  
  return `
    <div class="request-card">
      <div class="request-card-head">
        <div class="person-cell">
          ${avatarHtml(r.emp_name, r.avatar_color, 'avatar-sm')}
          <div>
            <div class="name">
              ${esc(r.emp_name)}
              <span class="badge badge-info" style="margin-left:4px;">${esc(REQ_TYPE_LABELS[r.req_type])} · ${esc(r.sub_type)}</span>
            </div>
            <div class="sub tabular">${esc(r.req_no)} · ${esc(r.dept_name || '-')}</div>
          </div>
        </div>
        <span class="badge ${st.cls}">${st.label}${r.status === 'pending' ? ` · 第${r.current_step}步` : ''}</span>
      </div>
      
      <div class="request-card-meta">
        <span><strong>详情：</strong>${esc(detailText)}</span>
        <span><strong>直属主管：</strong>${esc(r.approver_name || '-')}</span>
        ${r.req_type === 'leave' && r.days >= 3 ? `<span><strong>二级复核：</strong>${esc(r.hr_approver_name || 'HR')}</span>` : ''}
      </div>
      
      <div class="request-card-reason">${esc(r.reason)}</div>

            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <button class="btn-link" data-view-logs="${r.id}">查看审批流转 (${r.logs?.length || 0})</button>
        <div style="display:flex;gap:8px;">
          ${allowCancel && r.status === 'pending' && r.emp_id === ctx.user.id
            ? `<button class="btn btn-secondary btn-sm" data-cancel-req="${r.id}">撤销申请</button>` : ''}
          ${showActions && r.status === 'pending' ? `
            <button class="btn btn-danger-outline btn-sm" data-reject-req="${r.id}">驳回</button>
            <button class="btn btn-success btn-sm" data-approve-req="${r.id}">同意</button>
          ` : ''}
        </div>
      </div>
      
      <div id="logs-${r.id}" class="hidden" style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--border);">
        <div class="timeline" style="margin:0;">
          ${(r.logs || []).map((l) => `
            <div class="timeline-item ${esc(l.action)}">
              <div class="timeline-title">${esc(l.approver_name)} · ${l.action === 'submit' ? '发起申请' : l.action === 'approve' ? '同意' : l.action === 'reject' ? '驳回' : '撤销'}</div>
              <div class="timeline-meta">${esc(l.comment || '')} · ${esc(l.created_at || '')}</div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function bindRequestCardEvents(container, ctx) {
  container.querySelectorAll('[data-view-logs]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(`logs-${btn.dataset.viewLogs}`)?.classList.toggle('hidden');
    });
  });
  container.querySelectorAll('[data-cancel-req]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiRequest(`/api/requests/${btn.dataset.cancelReq}/cancel`, { method: 'POST', body: {} });
        ctx.toast('已撤销申请并释放冻结假期额度', 'success');
        ctx.refresh();
      } catch (e) { ctx.toast(e.message, 'error'); }
    });
  });
  container.querySelectorAll('[data-approve-req]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      ctx.openModal('确认审批通过', `
        <form id="form-approve" class="form-stack">
          <div class="field"><label>审批意见</label><textarea name="comment" class="textarea" placeholder="同意，自动联动更新考勤/余额/打卡记录"></textarea></div>
          <div class="modal-actions">
            <button type="button" class="btn btn-secondary" data-close-modal>取消</button>
            <button type="submit" class="btn btn-success">确认同意</button>
          </div>
        </form>
      `, (modal) => {
        modal.querySelector('#form-approve').addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const comment = new FormData(ev.target).get('comment');
          try {
            const res = await apiRequest(`/api/requests/${btn.dataset.approveReq}/approve`, { method: 'POST', body: { comment } });
            ctx.toast(res.current_step === 2 ? '主管已同意，已流转至 HR 复核' : '审批通过，已自动同步考勤数据', 'success');
            ctx.closeModal();
            ctx.refresh();
          } catch (e) { ctx.toast(e.message, 'error'); }
        });
      });
    });
  });
    container.querySelectorAll('[data-reject-req]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      ctx.openModal('驳回申请单', `
        <form id="form-reject" class="form-stack">
          <div class="field"><label>驳回原因 *</label><textarea name="comment" class="textarea" required placeholder="请说明驳回原因"></textarea></div>
          <div class="modal-actions">
            <button type="button" class="btn btn-secondary" data-close-modal>取消</button>
            <button type="submit" class="btn btn-danger">确认驳回</button>
          </div>
        </form>
      `, (modal) => {
        modal.querySelector('#form-reject').addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const comment = new FormData(ev.target).get('comment');
          try {
            await apiRequest(`/api/requests/${btn.dataset.rejectReq}/reject`, { method: 'POST', body: { comment } });
            ctx.toast('已驳回申请', 'success');
            ctx.closeModal();
            ctx.refresh();
          } catch (e) { ctx.toast(e.message, 'error'); }
        });
      });
    });
  });
}

// ==================== 7. 月度考勤报表 ====================
export async function renderReports(container, ctx) {
  const state = ctx.viewState.reports || (ctx.viewState.reports = { month: monthStr(), deptId: '' });
  const params = new URLSearchParams({ month: state.month });
  if (state.deptId) params.set('dept_id', state.deptId);
  const [report, deptsData] = await Promise.all([
    apiRequest(`/api/reports/monthly?${params.toString()}`),
    apiRequest('/api/departments'),
  ]);
  
  container.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div class="toolbar-group">
          <input id="rep-month" class="input" type="month" value="${esc(state.month)}" />
          <select id="rep-dept" class="select">
            <option value="">全部部门</option>
            ${deptsData.departments.map((d) => `<option value="${d.id}" ${String(state.deptId) === String(d.id) ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}
          </select>
          <button id="rep-apply" class="btn btn-secondary btn-sm">生成报表</button>
        </div>
        <div class="toolbar-group">
          <span class="text-xs muted">当月应出勤：<strong>${report.expectedWorkdays}</strong> 天</span>
          <button id="rep-export" class="btn btn-primary btn-sm">导出 CSV（Excel）</button>
        </div>
      </div>
      
      <div class="legend-row">
        <span class="legend-item"><span class="matrix-cell mc-normal">✓</span>正常</span>
        <span class="legend-item"><span class="matrix-cell mc-late">L</span>迟到</span>
        <span class="legend-item"><span class="matrix-cell mc-early">E</span>早退</span>
        <span class="legend-item"><span class="matrix-cell mc-missing">M</span>缺卡</span>
        <span class="legend-item"><span class="matrix-cell mc-leave">V</span>请假</span>
        <span class="legend-item"><span class="matrix-cell mc-half_day">½</span>半天假</span>
        <span class="legend-item"><span class="matrix-cell mc-trip">T</span>出差</span>
        <span class="legend-item"><span class="matrix-cell mc-weekend">休</span>周末/节假日</span>
      </div>

      <div class="matrix-wrap">
        <table class="matrix-table">
          <thead>
            <tr>
              <th class="sticky-col">员工</th>
              ${report.dates.map((d) => `<th style="${d.dayType !== 'workday' ? 'color:#94a3b8;' : ''}">${d.day}</th>`).join('')}
              <th>实出勤</th>
              <th>迟/早</th>
              <th>缺卡</th>
              <th>请假</th>
              <th>加班h</th>
              <th>计薪天</th>
            </tr>
          </thead>
          <tbody>
            ${report.matrix.length === 0 ? `<tr><td colspan="${report.dates.length + 7}" class="empty-state">暂无报表数据</td></tr>` : report.matrix.map((row) => `
              <tr>
                <td class="sticky-col">
                  <strong>${esc(row.name)}</strong>
                  <div class="text-xs muted">${esc(row.dept_name || '-')}</div>
                </td>
                ${report.dates.map((d) => {
                  const c = row.cells[d.date] || { status: 'future' };
                  const meta = STATUS_META[c.status] || STATUS_META.future;
                  const tip = c.first_in || c.last_out
                    ? `${d.date} ${meta.label} · ${c.first_in || '--'} ~ ${c.last_out || '--'} (${c.work_hours || 0}h)`
                    : `${d.date} ${meta.label}${c.leave_type ? ' · ' + c.leave_type : ''}`;
                  return `<td><span class="matrix-cell ${meta.mc}" title="${esc(tip)}">${meta.code}</span></td>`;
                }).join('')}
                <td class="tabular"><strong>${row.summary.presentDays}</strong></td>
                <td class="tabular">${row.summary.lateCount}/${row.summary.earlyCount}</td>
                <td class="tabular" style="${row.summary.missingCount ? 'color:#dc2626;font-weight:600;' : ''}">${row.summary.missingCount}</td>
                <td class="tabular">${row.summary.leaveDays}</td>
                <td class="tabular">${row.summary.overtimeHours}</td>
                <td class="tabular" style="font-weight:700;color:var(--primary);">${row.summary.paidDays}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

    container.querySelector('#rep-apply')?.addEventListener('click', () => {
    state.month = container.querySelector('#rep-month').value;
    state.deptId = container.querySelector('#rep-dept').value;
    ctx.refresh();
  });
  container.querySelector('#rep-export')?.addEventListener('click', async () => {
    try {
      await downloadCsv(`/api/reports/monthly?${params.toString()}&format=csv`, `考勤月报_${state.month}.csv`);
      ctx.toast('已导出 CSV（UTF-8 BOM，Excel 打开无乱码）', 'success');
    } catch (e) { ctx.toast(e.message, 'error'); }
  });
}

// ==================== 8. 规则与权限设置 ====================
export async function renderSettings(container, ctx) {
  const { settings } = await apiRequest('/api/settings');
  const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  const canEdit = ['admin', 'hr'].includes(ctx.user.role);

    container.innerHTML = `
    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">考勤计算全局规则</div>
            <div class="card-sub">参考 Frappe HR 社区高频实践配置</div>
          </div>
          ${canEdit ? '' : '<span class="badge badge-neutral">只读权限</span>'}
        </div>
        <form id="form-settings">
          <div class="switch-row">
            <div>
              <strong>企业名称</strong>
              <div class="text-xs muted">显示在系统侧边栏与导出报表抬头</div>
            </div>
            <input name="company_name" class="input" value="${esc(map.company_name || '')}" ${canEdit ? '' : 'disabled'} style="width:190px;" />
          </div>
          <div class="switch-row">
            <div>
              <strong>自动扣减午休时长</strong>
              <div class="text-xs muted">计算有效工时时按班次午休窗口自动扣减（Issue #1960）</div>
            </div>
            <select name="deduct_lunch_enabled" class="select" ${canEdit ? '' : 'disabled'}>
              <option value="true" ${map.deduct_lunch_enabled === 'true' ? 'selected' : ''}>开启</option>
              <option value="false" ${map.deduct_lunch_enabled === 'false' ? 'selected' : ''}>关闭</option>
            </select>
          </div>
          <div class="switch-row">
            <div>
              <strong>自动闭环前日未签退</strong>
              <div class="text-xs muted">次日签到时检测未关闭记录并提示异常（Issue #4648）</div>
            </div>
            <select name="auto_close_open_checkin" class="select" ${canEdit ? '' : 'disabled'}>
              <option value="true" ${map.auto_close_open_checkin === 'true' ? 'selected' : ''}>开启</option>
              <option value="false" ${map.auto_close_open_checkin === 'false' ? 'selected' : ''}>关闭</option>
            </select>
          </div>
          <div class="switch-row">
            <div>
              <strong>每人每月补卡申诉上限</strong>
              <div class="text-xs muted">超过上限后系统自动拦截新补卡申请</div>
            </div>
            <input name="makeup_monthly_limit" class="input tabular" type="number" min="1" max="15" value="${esc(map.makeup_monthly_limit || '3')}" ${canEdit ? '' : 'disabled'} style="width:90px;" />
          </div>
          <div class="switch-row">
            <div>
              <strong>请假 HR 复核阈值（天）</strong>
              <div class="text-xs muted">单次请假达到此天数需主管审批后再由 HR 复核</div>
            </div>
            <input name="hr_review_threshold_days" class="input tabular" type="number" min="1" max="30" value="${esc(map.hr_review_threshold_days || '3')}" ${canEdit ? '' : 'disabled'} style="width:90px;" />
          </div>
          ${canEdit ? `<div style="margin-top:16px;text-align:right;"><button type="submit" class="btn btn-primary btn-sm">保存规则配置</button></div>` : ''}
        </form>
      </section>
      
      <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">RBAC 角色权限矩阵</div>
            <div class="card-sub">当前身份：<strong>${esc(ctx.user.name)}</strong>（${esc(ROLE_LABELS[ctx.user.role])}）</div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>功能模块</th><th>员工</th><th>主管</th><th>HR</th><th>管理员</th></tr>
            </thead>
            <tbody>
              <tr><td>个人打卡 / 请假 / 补卡 / 加班</td><td>✓</td><td>✓</td><td>✓</td><td>✓</td></tr>
              <tr><td>审批本部门申请单</td><td class="muted">-</td><td>✓</td><td>✓</td><td>✓</td></tr>
              <tr><td>HR 二级复核审批</td><td class="muted">-</td><td class="muted">-</td><td>✓</td><td>✓</td></tr>
              <tr><td>查看全公司考勤与导出报表</td><td class="muted">本人</td><td class="muted">本部门</td><td>✓</td><td>✓</td></tr>
              <tr><td>员工入职 / 转正 / 离职</td><td class="muted">-</td><td class="muted">-</td><td>✓</td><td>✓</td></tr>
              <tr><td>班次规则 / 节假日 / 设备同步</td><td class="muted">-</td><td class="muted">-</td><td>✓</td><td>✓</td></tr>
            </tbody>
          </table>
        </div>
        <div style="margin-top:16px;padding:12px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border);font-size:12.5px;color:var(--text-secondary);">
          <strong>开源参考说明</strong><br/>
          本系统架构参考自 GitHub 知名开源项目：<code>frappe/hrms</code>（班次与考勤计算引擎、半天假、月报矩阵）、<code>horilla/horilla-hr</code>（仪表盘与生命周期）、<code>orangehrm/orangehrm</code>（组织层级与假期账本）及 <code>yuqing2026/ruoyi-office</code>（中国本土 OA 审批与 RBAC 实践）。
        </div>
      </section>
    </div>
  `;

    container.querySelector('#form-settings')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      await apiRequest('/api/settings', { method: 'PUT', body: { settings: Object.fromEntries(new FormData(ev.target).entries()) } });
      ctx.toast('全局规则配置已保存', 'success');
      ctx.refresh();
    } catch (e) { ctx.toast(e.message, 'error'); }
  });
}
