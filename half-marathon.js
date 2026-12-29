'use strict';

// The training schedule is fixed in local calendar days. Never use UTC conversion
// of a local midnight, which could shift dates across daylight-saving changes.
const HM_START = '2026-12-28';
const HM_RACE = '2027-05-02';
const HM_WEEKS = [
  ['R','1 RW','S','1 RW','R','S','2 L'],
  ['R','1.5 RW','S','1.5 RW','R','S','2.5 L'],
  ['R','2 RW','S','2 RW','R','S','3 L'],
  ['R','2 RW','S','1.5 RW','R','S','2.5 L'],
  ['R','2 E','S','2.5 E+S','R','X','3.5 L'],
  ['R','2.5 E','S','2.5 E+S','R','X','4 L'],
  ['R','3 E','S','3 E+S','R','X','5 L'],
  ['R','2.5 E','S','2.5 E+S','R','X','4 L'],
  ['R','3 E+S','1 E','3 E+S','R','X','6 L'],
  ['R','3 E+S','1.5 E','3 E+S','R','X','6.5 L'],
  ['R','3.5 E+S','2 E','3.5 T+S','R','X','7 L'],
  ['R','3 E+S','1 E','3 E+S','R','X','5 L'],
  ['R','3.5 E+S','2 E','3.5 E+S','R','X','8 L'],
  ['R','4 E+S','2 E','4 T+S','R','X','9 L'],
  ['R','4 E+S','2 E','4 E+S','R','X','10 L'],
  ['R','4.5 E+S','2 E','4.5 E+S','R','X','11 L'],
  ['R','3.5 E+S','1.5 E','3 E','R','W','7 L'],
  ['R','3 E','R','2 E','R','W','13.1 Race']
];
const HM_PHASES = [
  ['Rebuild your foundation','Jog/walk at an easy conversational effort. Begin with 60 seconds jogging / 60 seconds walking; progress only when comfortable.'],
  ['Build endurance','Transition to continuous easy running if comfortable. Walk breaks are always fine.'],
  ['Half marathon conditioning','Keep most running easy; only the marked tempo runs contain 10 minutes of moderate effort, if recovered.'],
  ['Peak endurance','Rehearse race-day breakfast, fluids, fuel, clothes and shoes. The 11-mile run is conditional; shorten at roughly 2.5 hours or if recovery is poor.'],
  ['Taper & race','Reduce training, keep strength light, and avoid heavy lifting in race week.']
];
const HM_LABELS = {R:'Rest & recovery',RW:'Run / walk',E:'Easy run',L:'Long run',T:'Controlled tempo',S:'Runner strength',X:'Cross-training',W:'Easy walk',Race:'Race day'};
const hmOrdinal = day => Math.round(Date.parse(day+'T00:00:00Z')/86400000);
const hmDateAt = index => new Date((hmOrdinal(HM_START)+index)*86400000).toISOString().slice(0,10);
const hmIndex = day => hmOrdinal(day)-hmOrdinal(HM_START);
const hmWeekFor = day => Math.max(0,Math.min(17,Math.floor(hmIndex(day)/7)||0));
const HM_DAYS = HM_WEEKS.flatMap((week,w)=>week.map((raw,d)=>{
  const match=/^([\d.]+) (RW|E|T|L|Race)(\+S)?$/.exec(raw);
  return {date:hmDateAt(w*7+d),week:w,day:d,miles:match?Number(match[1]):0,kind:match?match[2]:raw,strength:raw==='S'||Boolean(match?.[3]),raw};
}));
const hmDay = day => {const row=HM_DAYS[hmIndex(day)];return row?.date===day?row:undefined;};
const hmPhase = week => HM_PHASES[Math.min(4,Math.floor(week/4))];
const hmNumber = n => Number(n.toFixed(1)).toLocaleString(undefined,{maximumFractionDigits:1});
const hmNum = (n,min,max,fallback) => n !== null && n !== '' && Number.isFinite(Number(n)) ? Math.max(min,Math.min(max,Number(n))) : fallback;
function hmNormalize(raw) {
  const state={pace:hmNum(raw?.pace,6,25,12),carbs:hmNum(raw?.carbs,30,60,40),weight:hmNum(raw?.weight,50,600,null),days:{}};
  const records=raw?.days;
  if(records && typeof records==='object' && !Array.isArray(records)){
    for(const [day,row] of Object.entries(records)){
      if(!hmDay(day)||!row||typeof row!=='object')continue;
      const item={};
      if(['done','skipped'].includes(row.status))item.status=row.status;
      for(const [key,max] of Object.entries({carbs:1000,fluids:10000,sodium:10000,effort:10,pain:10})){
        if(row[key]!==null && row[key]!=='' && Number.isFinite(Number(row[key])) && Number(row[key])>=0 && Number(row[key])<=max)item[key]=Number(row[key]);
      }
      if(typeof row.notes==='string' && row.notes.trim())item.notes=row.notes.slice(0,500);
      if(Object.keys(item).length)state.days[day]=item;
    }
  }
  return state;
}
let halfPlan=hmNormalize();
let hmSelectedWeek=null;
let hmSelectedDate=null;
let hmRunDraft=null;
function hmDefaultPlan(day) {return hmDay(day)?'H':{1:'A',3:'B',5:'C'}[new Date(day+'T12:00:00').getDay()]||'A';}
function hmStrengthCount(day,index){
  const workout=hmDay(day);
  return !workout||workout.week<2||workout.week>=16||(workout.day===5&&workout.week<4)||index===2?2:3;
}
function hmWeight() {
  const latest=activities.filter(e=>e.type==='weight'&&e.date<=today).slice().sort((a,b)=>b.date.localeCompare(a.date)||(b.time||'').localeCompare(a.time||''))[0];
  return halfPlan.weight ?? latest?.amount ?? null;
}
function hmFuel(day){
  const min=day.miles*halfPlan.pace, hours=min/60;
  const g= min>=60?Math.round(hours*halfPlan.carbs):0;
  const weight=hmWeight();
  const pre=min<60?'20–40 g carbs (80–160 carb kcal), if needed':min<90?'40–70 g carbs (160–280 carb kcal)':'75–120 g carbs (300–480 carb kcal)';
  const post=min<60?'A balanced meal with about 25–35 g protein':min<90?'60–90 g carbs and 25–35 g protein':'80–110 g carbs and 25–40 g protein';
  return {min,hours,g,kcal:g*4,burn:weight?Math.round(weight/2.20462262*day.miles*1.609344):null,pre,post};
}
function hmActual(day) {
  const runs=activities.filter(e=>e.date===day.date&&e.type==='run'&&['run','mixed'].includes(movementMode(e)));
  const miles=runs.reduce((n,e)=>n+e.miles,0);
  const minutes=runs.reduce((n,e)=>n+e.amount,0);
  const sets=sessions[day.date+'-H']||[];
  const strengthDone=day.strength&&exercisesFor(day.date+'-H').every((_,i)=>exerciseSets(sets,i).filter(s=>s.done).length>=hmStrengthCount(day.date,i));
  const runDone=day.miles>0&&miles+0.01>=day.miles;
  return {miles,minutes,runDone,strengthDone,automatic:(day.miles>0||day.strength)&&(!day.miles||runDone)&&(!day.strength||strengthDone)};
}
function hmStatus(day) {
  const record=halfPlan.days[day.date]||{};
  const actual=hmActual(day);
  if(record.status==='done')return 'done';
  if(record.status==='skipped')return 'skipped';
  if(actual.automatic)return 'done';
  if(actual.miles||actual.strengthDone||(sessions[day.date+'-H']||[]).some(x=>x.done))return 'partial';
  return 'planned';
}
function hmTitle(day){
  const base=(day.miles?hmNumber(day.miles)+' mi · ':'')+HM_LABELS[day.kind];
  return base+(day.strength&&day.kind!=='S'?' + strength':'');
}
function hmDescription(day){
  if(day.kind==='RW')return '5 min brisk walk, alternate 60 sec jog/60 sec walk, then cool down for 5 min. Keep effort 3–4/10.';
  if(day.kind==='L')return day.week===15?'Easy, conversational; shorten if approaching 2.5 hours or if you are struggling to recover.':'Easy, conversational pace. Walking breaks are welcome. Use the individualized fuel guide.';
  if(day.kind==='Race')return '13.1 miles. Start conservatively and use the fuel and run/walk strategy you have practiced.';
  if(day.kind==='T')return 'Easy warm-up, 10 min at moderate effort (5–6/10), then cool down within the total distance. Skip tempo if fatigued.';
  if(day.kind==='E')return 'Conversational pace, effort 3–4/10. Use walk breaks whenever necessary.';
  if(day.kind==='S')return 'Runner-focused strength, 25–40 min. Keep 2–3 reps in reserve; start light.'+(day.day===5?' Light only, so Sunday legs are fresh.':'');
  if(day.kind==='X')return '30 minutes of low-impact cycling, swimming or elliptical at easy effort.';
  if(day.kind==='W')return 'Gentle walk; no pace or distance requirement.';
  return 'Rest. Optional gentle mobility or walking. Prioritize sleep and recovery.';
}
function hmSetStatus(day,statusValue){
  const row=(halfPlan.days[day] ||= {});
  if(statusValue)row.status=statusValue;else delete row.status;
  if(!Object.keys(row).length)delete halfPlan.days[day];
  save('Training plan updated.');render();
}
function hmLaunchRun(day){
  const entry=hmDay(day);
  if(!entry||!entry.miles)return;
  hmRunDraft=entry;
  openMainTab('run');
}
function hmLaunchStrength(day){
  editingEntry=null;tab='workout';section='entry';backlog=false;date=day;plan='H';
  rotateVerse();render();view.scrollIntoView({block:'start'});
}
function hmOpen(day=today){
  const actual=hmDay(day);
  hmSelectedWeek=actual?actual.week:hmWeekFor(today);
  hmSelectedDate=actual?actual.date:hmDateAt(hmSelectedWeek*7);
  openMainTab('training');
}
function hmProgressCard(){
  const card=document.createElement('section');card.className='card hm-card hm-dashboard';
  const daysLeft=hmOrdinal(HM_RACE)-hmOrdinal(today);
  const day=hmDay(today);
  const weekly=HM_DAYS.slice(hmWeekFor(today)*7,hmWeekFor(today)*7+7);
  const planned=weekly.reduce((sum,row)=>sum+row.miles,0);
  const done=weekly.reduce((sum,row)=>sum+hmActual(row).miles,0);
  const status=day?hmStatus(day):'planned';
  const completed=weekly.filter(row=>hmStatus(row)==='done').length;
  const recovery=day&&!day.miles&&!day.strength;
  const statusLabel={done:'Complete',partial:'In progress',skipped:'Skipped',planned:'Planned'};
  const shortDay=['M','T','W','T','F','S','S'];
  card.innerHTML=`<div class="race-summary"><div><p class="hm-kicker">May 2, 2027 · Half marathon</p><h3 class="race-count">${daysLeft>0?daysLeft+' <small>days to race</small>':daysLeft===0?'Race day!':'Race finished'}</h3></div><span class="hm-tag">${day?'Week '+(day.week+1)+'/18':'13.1 mi'}</span></div>
  ${day?`<div class="today-workout"><div class="hm-heading"><h3>Today's training</h3><span class="hm-tag hm-${status}">${statusLabel[status]}</span></div>
  <div class="today-task"><div class="task-icon" aria-hidden="true">${day.miles?'↗':day.strength?'◆':day.kind==='R'?'☾':'↔'}</div><div><strong>${day.miles?hmNumber(day.miles)+' mi · '+HM_LABELS[day.kind]:HM_LABELS[day.kind]}</strong><p>${day.kind==='R'?'Recovery is part of the plan.':day.kind==='S'?'25–40 min · keep reps in reserve':day.kind==='X'?'30 min · low-impact, easy effort':day.kind==='W'?'Easy effort · no distance target':day.kind==='Race'?'Use your practiced race strategy.':day.kind==='T'?'Moderate effort only if recovered.':'Comfortable, conversational effort'}</p></div></div>
  ${day.strength&&day.kind!=='S'?'<div class="today-task"><div class="task-icon" aria-hidden="true">◆</div><div><strong>Runner strength</strong><p>25–40 min · keep reps in reserve</p></div></div>':''}
  <div class="hm-actions">${day.miles?'<button class="primary" data-hm-run>Log planned run</button>':''}${day.strength?'<button '+(!day.miles?'class="primary" ':'')+'data-hm-strength>Open strength workout</button>':''}${recovery&&status!=='done'?'<button class="primary" data-hm-recover>Mark '+(day.kind==='R'?'recovery':'session')+' complete</button>':''}<button data-hm-open>View training plan</button></div></div>`:`<p>${daysLeft>0?'Your training starts December 28.':'Review your training plan and history.'}</p><div class="hm-actions"><button class="primary" data-hm-open>View training plan</button></div>`}
  <div class="weekly-training"><div class="hm-heading"><h3>This week</h3><strong>${completed}/7 days complete</strong></div>
  <div class="week-dots">${weekly.map((row,i)=>{const state=hmStatus(row);return `<div><span>${shortDay[i]}</span><button type="button" class="week-dot hm-${state}${row.date===today?' current-day':''}" data-hm-dot="${row.date}" aria-label="${dateLabel(row.date)} · ${hmTitle(row)} · ${statusLabel[state]}" title="${hmTitle(row)} · ${statusLabel[state]}">${state==='done'?'✓':state==='partial'?'◐':state==='skipped'?'–':row.kind==='R'?'☾':'·'}</button></div>`;}).join('')}</div>
  <div class="hm-progress-line"><span>${hmNumber(done)} / ${hmNumber(planned)} mi logged this week</span><progress max="${planned||1}" value="${Math.min(done,planned)}" aria-label="Weekly planned mileage progress"></progress></div></div>`;
  card.querySelector('[data-hm-open]').onclick=()=>hmOpen();
  if(day?.miles)card.querySelector('[data-hm-run]').onclick=()=>hmLaunchRun(day.date);
  if(day?.strength)card.querySelector('[data-hm-strength]').onclick=()=>hmLaunchStrength(day.date);
  const recover=card.querySelector('[data-hm-recover]');if(recover)recover.onclick=()=>hmSetStatus(day.date,'done');
  card.querySelectorAll('[data-hm-dot]').forEach(button=>button.onclick=()=>hmOpen(button.dataset.hmDot));
  return card;
}
function hmFuelHTML(day){
  const f=hmFuel(day);
  const hr=f.hours;
  const long=f.min>=60;
  return `<section class="card hm-card hm-fuel"><h3>${day.kind==='Race'?'Race-day fuel':'Long-run fuel'} · ${hmNumber(day.miles)} mi</h3>
    <p>Estimated ${Math.round(f.min)} min at ${hmNumber(halfPlan.pace)} min/mi. Change settings below to match your pace.</p>
    <div class="hm-metrics"><div><span>Carbs during</span><strong>${f.g} g</strong></div><div><span>Fuel energy</span><strong>${f.kcal} kcal</strong></div><div><span>Estimated burn*</span><strong>${f.burn===null?'—':f.burn+' kcal'}</strong></div></div>
    <dl class="hm-fuel-dl"><dt>Before</dt><dd>${f.pre}. For longer runs, eat 2–3 hours before if practical.</dd><dt>During</dt><dd>${long?halfPlan.carbs+' g carbs/hr · '+(halfPlan.carbs*4)+' kcal/hr. Sip regularly and practice small portions every 20–30 min. Include any sports drink carbs in the total.':'Water as needed; gels usually unnecessary for short easy runs.'}</dd><dt>Fluids / electrolytes</dt><dd>${long?'A flexible starting range: 400–800 mL fluids/hr ('+Math.round(400*hr)+'–'+Math.round(800*hr)+' mL total); sodium 300–600 mg/hr ('+Math.round(300*hr)+'–'+Math.round(600*hr)+' mg total). Adjust for thirst, sweat, weather and tolerance. Don’t force drinking.':'Drink to thirst and refill after.'}</dd><dt>After</dt><dd>${f.post}, plus fluids and a normal meal.</dd></dl>
    <p class="hm-small">*Running-only calorie estimate based on weight and distance; run/walk, terrain and individual needs vary. This is not a calorie replacement or daily calorie limit.</p>
    ${long?'<p>Fuel example: a 25 g carb gel plus the remaining carbs from a sports drink or other familiar fuel. Read labels and adjust portions; practice your race fuel now.</p>':''}</section>`;
}
function hmRender(){
  if(hmSelectedWeek===null)hmSelectedWeek=hmWeekFor(today);
  const w=hmSelectedWeek;
  const week=HM_DAYS.slice(w*7,w*7+7);
  if(!week.some(row=>row.date===hmSelectedDate))hmSelectedDate=week.find(row=>row.date===today)?.date||week[0].date;
  const chosen=hmDay(hmSelectedDate);
  const phase=hmPhase(w);
  const completed=week.filter(row=>hmStatus(row)==='done').length;
  const planMiles=week.reduce((sum,row)=>sum+row.miles,0);
  const logMiles=week.reduce((sum,row)=>sum+hmActual(row).miles,0);
  const totalPlan=HM_DAYS.reduce((sum,row)=>sum+row.miles,0);
  const overall=HM_DAYS.filter(row=>hmStatus(row)==='done').length;
  const actual=hmActual(chosen),record=halfPlan.days[chosen.date]||{};
  const longDays=HM_DAYS.filter(row=>row.kind==='L'||row.kind==='Race');
  view.innerHTML=`<h2>Half Marathon Training</h2><section class="card hm-card hm-hero"><p class="hm-kicker">Road to May 2, 2027</p><h3>13.1 miles · 18 weeks</h3><p>Return to running, build consistency, finish strong.</p><div class="hm-metrics"><div><span>Week</span><strong>${w+1}/18</strong></div><div><span>Days complete</span><strong>${overall}/126</strong></div><div><span>Planned miles</span><strong>${hmNumber(totalPlan)}</strong></div></div></section>
  <section class="card hm-card"><div class="hm-heading"><h3>Week ${w+1} · ${phase[0]}</h3><span class="hm-tag">${completed}/7 days</span></div><p>${dateLabel(week[0].date)} – ${dateLabel(week[6].date)}</p><p>${phase[1]}</p>
  <div class="hm-week-controls"><button id="hm-prev" ${w===0?'disabled':''}>‹ Previous</button><label>Training week<select id="hm-week">${HM_WEEKS.map((_,i)=>`<option value="${i}" ${w===i?'selected':''}>Week ${i+1} · ${dateLabel(hmDateAt(i*7))}</option>`).join('')}</select></label><button id="hm-next" ${w===17?'disabled':''}>Next ›</button></div>
  <button id="hm-today">Today’s training</button><div class="hm-progress-line"><span>${hmNumber(logMiles)} / ${hmNumber(planMiles)} mi logged</span><progress max="${planMiles||1}" value="${Math.min(logMiles,planMiles)}"></progress></div>
  <div class="hm-days">${week.map(row=>`<button class="hm-day" data-hm-date="${row.date}" aria-pressed="${row.date===hmSelectedDate}"><span class="hm-day-date">${new Date(row.date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'})} <b>${row.date.slice(8)}</b></span><span class="hm-day-task">${hmTitle(row)}</span><span class="hm-day-state hm-${hmStatus(row)}">${hmStatus(row)==='done'?'✓ Done':hmStatus(row)==='skipped'?'Skipped':hmStatus(row)==='partial'?'In progress':'Planned'}</span></button>`).join('')}</div></section>
  <section class="card hm-card" id="hm-selected"><div class="hm-heading"><div><p class="hm-kicker">${dateLabel(chosen.date)}</p><h3>${hmTitle(chosen)}</h3></div><span class="hm-tag hm-${hmStatus(chosen)}">${hmStatus(chosen)}</span></div><p>${hmDescription(chosen)}</p>${chosen.strength&&chosen.kind!=='S'?'<p>Also: runner strength, 25–40 min. Keep 2–3 reps in reserve and no lifting to failure.</p>':''}
  ${chosen.miles?`<p><strong>Logged:</strong> ${hmNumber(actual.miles)} mi · ${Math.round(actual.minutes)} min (run and run/walk)</p>`:''}
  ${chosen.strength?`<p><strong>Strength:</strong> ${actual.strengthDone?'Prescribed sets complete':'Not yet complete'}</p>`:''}
  <div class="hm-actions">${chosen.miles?'<button id="hm-log-run">Log this run</button>':''}${chosen.strength?'<button id="hm-log-strength">Open strength workout</button>':''}<button id="hm-done" aria-pressed="${hmStatus(chosen)==='done'}">Mark complete</button><button id="hm-skip">Mark skipped</button>${record.status?'<button id="hm-reset">Clear manual status</button>':''}</div>
  <form id="hm-notes"><div class="hm-form-grid"><label>Effort (0–10)<input name="effort" type="number" min="0" max="10" step="1" value="${record.effort??''}"></label><label>Pain (0–10)<input name="pain" type="number" min="0" max="10" step="1" value="${record.pain??''}"></label></div>${['L','Race'].includes(chosen.kind)?`<div class="hm-form-grid"><label>Carbs consumed (g)<input name="carbs" type="number" min="0" max="1000" value="${record.carbs??''}"></label><label>Fluids (mL)<input name="fluids" type="number" min="0" max="10000" value="${record.fluids??''}"></label><label>Sodium (mg)<input name="sodium" type="number" min="0" max="10000" value="${record.sodium??''}"></label></div>`:''}<label>Training / recovery notes<textarea name="notes" rows="3" maxlength="500"></textarea></label><button type="submit">Save daily check-in</button></form></section>
  ${['L','Race'].includes(chosen.kind)?hmFuelHTML(chosen):''}
  <section class="card hm-card"><h3>Long-run fuel settings</h3><form id="hm-settings"><div class="hm-form-grid"><label>Easy pace (min/mi)<input name="pace" type="number" min="6" max="25" step="0.1" value="${halfPlan.pace}" required></label><label>Carbs per hour (g)<input name="carbs" type="number" min="30" max="60" step="1" value="${halfPlan.carbs}" required></label><label>Weight override (lb)<input name="weight" type="number" min="50" max="600" step="0.1" placeholder="${hmWeight()??'Use weigh-in'}" value="${halfPlan.weight??''}"></label></div><p class="hm-small">Default pace is an estimate, not a pace goal. Leave weight blank to use your most recent weigh-in. No mid-run fuel is usually needed for easy runs under an hour.</p><button>Update fuel calculations</button></form></section>
  <section class="card hm-card"><h3>All long runs & race</h3><p>Tap a date to see full instructions and log your run. Burn estimates require a weigh-in or weight override.</p><div class="hm-table"><table><thead><tr><th>Date / mi</th><th>Time</th><th>Carbs</th><th>Fuel kcal</th><th>Est. burn*</th></tr></thead><tbody>${longDays.map(row=>{const f=hmFuel(row);return `<tr><td><button data-hm-long="${row.date}">${dateLabel(row.date)}<br><b>${row.miles} mi</b></button></td><td>${Math.round(f.min)}m</td><td>${f.g} g</td><td>${f.kcal}</td><td>${f.burn===null?'—':f.burn}</td></tr>`;}).join('')}</tbody></table></div></section>
  <details class="hm-card"><summary>Training guidance & plan comparison</summary><h3>How this compares</h3><p>Our 18-week return-to-running plan starts with 2-mile long runs and builds toward a conditional 11-mile peak, with 3–4 run days and two strength sessions most weeks.</p><p><a href="https://www.halhigdon.com/training-programs/half-marathon-training/novice-1-half-marathon/" target="_blank" rel="noopener noreferrer">Hal Higdon Novice 1</a> uses a 12-week approach with a 10-mile peak; ours adds a gradual return-to-running block. <a href="https://www.jeffgalloway.com/training/half-marathon-training/" target="_blank" rel="noopener noreferrer">Jeff Galloway</a> uses intentional walk breaks, which are encouraged here. The 30–60 g/hour carbohydrate range for longer sessions follows general endurance-sports nutrition guidance. The plan has cutback weeks and a two-week taper. Both the peak run and faster running are conditional on recovery.</p><h3>Recovery rules</h3><p>Most runs at 3–4/10 (full sentences possible). Do not double up missed mileage. Repeat or reduce a week if recovery is poor. Aim for 7–9 hours of sleep. Stop running if pain becomes sharp, worsens, or changes your stride; seek medical care for persistent pain or urgent evaluation for exertional chest pain, fainting or severe unusual breathlessness.</p><h3>Daily nutrition</h3><p>Starting carbohydrate ranges, based on workload (grams per kilogram of body weight per day): rest 2–3, easy 3–4, long 4–5, peak endurance 4–6. Protein about 1.6–2 g/kg per day. These are flexible training-support estimates, not rules or calorie limits.</p><p>Eat enough to recover; prioritize carbohydrate-rich meals around your runs, adequate protein spread through the day, dietary fat and fluids. Fuel calories above are intake during exercise, not a daily calorie limit. Avoid aggressive calorie deficits as mileage increases.</p><p>Example for a two-hour long run: 100 g carbohydrate at 50 g/hour = 400 kcal during the run. Two 25 g gels plus 50 g carbohydrate from a drink is one way to reach it. Use labels and choose products you tolerate.</p></details>`;
  view.querySelector('#hm-notes textarea').value=record.notes||'';
  const selectWeek=number=>{hmSelectedWeek=Math.max(0,Math.min(17,number));hmSelectedDate=null;render();};
  view.querySelector('#hm-prev').onclick=()=>selectWeek(w-1);
  view.querySelector('#hm-next').onclick=()=>selectWeek(w+1);
  view.querySelector('#hm-week').onchange=e=>selectWeek(Number(e.target.value));
  view.querySelector('#hm-today').onclick=()=>{hmSelectedWeek=hmWeekFor(today);hmSelectedDate=hmDay(today)?.date||null;render();};
  view.querySelectorAll('[data-hm-date]').forEach(b=>b.onclick=()=>{hmSelectedDate=b.dataset.hmDate;render();});
  view.querySelectorAll('[data-hm-long]').forEach(b=>b.onclick=()=>{const row=hmDay(b.dataset.hmLong);hmSelectedWeek=row.week;hmSelectedDate=row.date;render();view.querySelector('#hm-selected').scrollIntoView({block:'start'});});
  const run=view.querySelector('#hm-log-run');if(run)run.onclick=()=>hmLaunchRun(chosen.date);
  const strength=view.querySelector('#hm-log-strength');if(strength)strength.onclick=()=>hmLaunchStrength(chosen.date);
  view.querySelector('#hm-done').onclick=()=>hmSetStatus(chosen.date,'done');
  view.querySelector('#hm-skip').onclick=()=>hmSetStatus(chosen.date,'skipped');
  const reset=view.querySelector('#hm-reset');if(reset)reset.onclick=()=>hmSetStatus(chosen.date,null);
  view.querySelector('#hm-settings').onsubmit=e=>{e.preventDefault();const fields=new FormData(e.currentTarget);halfPlan=hmNormalize({...halfPlan,pace:fields.get('pace'),carbs:fields.get('carbs'),weight:fields.get('weight')});save('Fuel settings saved.');render();};
  view.querySelector('#hm-notes').onsubmit=e=>{e.preventDefault();const fields=new FormData(e.currentTarget);const item={...record};for(const key of ['effort','pain','carbs','fluids','sodium','notes'])if(fields.has(key)){const value=fields.get(key);if(value==='')delete item[key];else item[key]=key==='notes'?value:Number(value);}halfPlan=hmNormalize({...halfPlan,days:{...halfPlan.days,[chosen.date]:item}});save('Daily check-in saved.');render();};
}
