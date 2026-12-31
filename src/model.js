export const START = '2026-12-25';
export const MIN_DATE = '2000-01-01';
export const CATEGORIES = ['Dining','Groceries','Transportation','Shopping','Entertainment','Health & fitness','Subscriptions','Bills & utilities','Education','Travel','Other'];
export const TYPES = ['Expense','Refund','Reimbursed','Payment','Deposit'];
export const COLORS = ['#31776b','#7089c0','#bc8056','#8c80bf','#d6ac57','#668a98','#a96880','#7b8c61','#d39a90','#5c87a2','#929292'];
export const iso = d => d.toISOString().slice(0,10);
export const parseDate = s => new Date(s+'T12:00:00Z');
export const addDays = (s,n) => {const d=parseDate(s); d.setUTCDate(d.getUTCDate()+n); return iso(d)};
export const daysBetween = (a,b) => Math.round((parseDate(b)-parseDate(a))/86400000);
export const periodIndex = date => Math.floor(daysBetween(START,date)/14);
export const MIN_PERIOD = periodIndex(MIN_DATE);
export const getPeriod = i => {const start=addDays(START,14*i); return {start,end:addDays(start,13)}};
export const monthOf = date => date.slice(0,7)+'-01';
export const moveMonth = (date,n) => {const d=parseDate(monthOf(date)); d.setUTCMonth(d.getUTCMonth()+n); return iso(d)};
export const getMonthRange = date => {const start=monthOf(date);return {start,end:addDays(moveMonth(start,1),-1)}};
export const rangeRows = (rows,{start,end}) => rows.filter(t=>t.date>=start&&t.date<=end);
export const pretty = (date,options={month:'short',day:'numeric'}) => parseDate(date).toLocaleDateString('en-CA',{...options,timeZone:'UTC'});
export const money = cents => new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD',minimumFractionDigits:2}).format(cents/100);
export const contribution=t=>t.type==='Expense'?t.cents:(t.type==='Refund'||t.type==='Reimbursed')?-t.cents:0;
export const net = rows => rows.reduce((sum,t)=>sum+contribution(t),0);
export const gross = rows => rows.filter(t=>t.type==='Expense').reduce((sum,t)=>sum+t.cents,0);
export const filterCategory = (rows,category) => category==='All'?rows:rows.filter(t=>t.category===category);
export const periodRows = (rows,i) => rangeRows(rows,getPeriod(i));
export const dateRangeLabel = (index) => {const {start,end}=getPeriod(index);return pretty(start,{month:'short',day:'numeric',...(start.slice(0,4)!==end.slice(0,4)?{year:'numeric'}:{})})+' – '+pretty(end,{month:'short',day:'numeric',year:'numeric'})};
export const today = () => new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/Toronto'}).format(new Date());
export function categoryFor(description) {
 const s=description.toLowerCase();
 if (/restaurant|cafe|coffee|starbucks|tim hortons|mcdonald|pizza|doordash|uber\s*eats|bubble tea|sushi|food court/.test(s)) return 'Dining';
 if (/petro|gas station|shell|esso|uber|lyft|ttc|presto|parking|transit|go train/.test(s)) return 'Transportation';
 if (/grocery|loblaws|no frills|sobeys|metro|freshco|costco|supermarket|walmart/.test(s)) return 'Groceries';
 if (/gym|fitness|sport|pharmacy|shoppers/.test(s)) return 'Health & fitness';
 if (/netflix|spotify|apple.com|subscription|chatgpt/.test(s)) return 'Subscriptions';
 if (/amazon|adidas|nike|uniqlo|mall/.test(s)) return 'Shopping';
 return 'Other';
}
export function parseCSV(input) {
 let all=[],row=[],value='',quoted=false;
 for(let i=0;i<input.length;i++){
 const ch=input[i];
 if(ch==='"'){if(quoted&&input[i+1]==='"'){value+='"';i++}else quoted=!quoted}
 else if(ch===','&&!quoted){row.push(value.trim());value=''}
 else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&input[i+1]==='\n')i++;row.push(value.trim());if(row.some(Boolean))all.push(row);row=[];value=''}
 else value+=ch;
 }
 if(quoted)throw Error('A quoted CSV field is incomplete.');
 row.push(value.trim());if(row.some(Boolean))all.push(row);
 if(!all.length)throw Error('Paste at least one transaction or select a CSV file.');
 const header=all[0].map(s=>s.replace(/^\uFEFF/,'').toLowerCase().replace(/[^a-z]/g,''));
 const dateIndex=header.findIndex(s=>['date','transactiondate','postingdate'].includes(s));
 const descIndex=header.findIndex(s=>['description','merchant','name','transaction','payee'].includes(s));
 const amountIndex=header.findIndex(s=>['amount','cad','spending','cost'].includes(s));
 const hasHeader=dateIndex>=0&&descIndex>=0&&amountIndex>=0;
 const cols=hasHeader?[dateIndex,descIndex,amountIndex,header.indexOf('category'),header.indexOf('type')]:[0,1,2,3,4];
 if(hasHeader)all.shift();
 if(!all.length)throw Error('CSV has no transaction rows.');
 return all.map((r,i)=>{
 let [date,description,amount,category,type]=cols.map(j=>r[j]||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||isNaN(parseDate(date))||iso(parseDate(date))!==date||date<MIN_DATE) throw Error('Row '+(i+1)+': use a valid date on or after Jan 1, 2000 (YYYY-MM-DD).');
 const numeric=Number(amount.replace(/[$,\s]/g,''));
 if(!description||!amount||!Number.isFinite(numeric)||Math.abs(numeric)>1000000||numeric===0) throw Error('Row '+(i+1)+': enter a description and valid, non-zero amount.');
 const typed=TYPES.find(t=>t.toLowerCase()===type.toLowerCase());
 if(type&&!typed)throw Error('Row '+(i+1)+': type must be Expense, Refund, Reimbursed, Payment or Deposit.');
 const cat=CATEGORIES.find(t=>t.toLowerCase()===category.toLowerCase());
 if(category&&!cat)throw Error('Row '+(i+1)+': category not recognized.');
 return {date,description,cents:Math.round(Math.abs(numeric)*100),category:cat||categoryFor(description),type:typed||(/petro[ -](?:gas|canada)/i.test(description)?'Reimbursed':/payment|thank you/i.test(description)?'Payment':numeric<0?'Refund':'Expense')};
 });
}
