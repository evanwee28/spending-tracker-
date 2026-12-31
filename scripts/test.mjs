import test from 'node:test';import assert from 'node:assert/strict';
import {START,getPeriod,periodIndex,parseCSV,net,gross,periodRows,filterCategory,getMonthRange,rangeRows,moveMonth,daysBetween} from '../src/model.js';
test('two-week intervals span calendar years',()=>{assert.deepEqual(getPeriod(0),{start:'2026-12-25',end:'2027-01-07'});assert.equal(periodIndex('2027-01-07'),0);assert.equal(periodIndex('2027-01-08'),1)});
test('exclude payments and subtract both reimbursements and refunds',()=>{const list=parseCSV('date,description,amount,category,type\n2026-12-25,Coffee,5,Dining,Expense\n2026-12-25,Petro-Gas,50,Transportation,\n2027-01-07,Refund,-2,Dining,\n2027-01-07,Payment,100,Other,Payment\n2027-01-08,"Market, Toronto",20,Groceries,Expense');assert.equal(net(periodRows(list,0)),-4700);assert.equal(gross(periodRows(list,0)),500);assert.equal(list[1].type,'Reimbursed');});

test('historical periods remain aligned to the original 14-day anchor',()=>{for (const date of ['2026-01-06','2026-05-15','2026-12-24']) {const index=periodIndex(date),period=getPeriod(index);assert.ok(index<0);assert.ok(period.start<=date&&date<=period.end);}assert.equal(periodIndex('2026-12-24'),-1);assert.deepEqual(getPeriod(-1),{start:'2026-12-11',end:'2026-12-24'});});
test('CSV accepts historical transactions and recognizes reimbursed fuel',()=>{const rows=parseCSV('date,description,amount,category,type\n2024-04-01,Petro-Canada,50,Transportation,\n2024-04-02,Coffee,5,Dining,Expense');assert.equal(rows[0].type,'Reimbursed');assert.equal(net(rows),-4500);assert.throws(()=>parseCSV('1999-12-31,Coffee,5,Dining,Expense'));});

test('category filters show only matching transactions without modifying full-period totals',()=>{const list=[{category:'Dining',cents:500,type:'Expense'},{category:'Shopping',cents:1200,type:'Expense'},{category:'Dining',cents:200,type:'Refund'}];assert.equal(filterCategory(list,'All').length,3);assert.equal(filterCategory(list,'Dining').length,2);assert.equal(net(filterCategory(list,'Dining')),300);assert.equal(filterCategory(list,'Transportation').length,0);assert.equal(net(list),1500);});

test('connection accepts only HTTPS Supabase gateways and same-site tracker links',async()=>{const {parseConnection}=await import('../src/connection.js');const origin='https://example.github.io',gateway='https://project-example.supabase.co/functions/v1/spending-gateway';assert.equal(parseConnection(gateway,origin),gateway);assert.equal(parseConnection(origin+'/tracker/#gateway='+encodeURIComponent(gateway),origin),gateway);assert.equal(parseConnection('https://other.example/#gateway='+encodeURIComponent(gateway),origin),null);assert.equal(parseConnection('https://example.supabase.co.evil.example/functions/v1/spending-gateway',origin),null);assert.equal(parseConnection('http://project-example.supabase.co/functions/v1/spending-gateway',origin),null);});

test('calendar months use actual lengths, including leap years and year boundaries',()=>{assert.deepEqual(getMonthRange('2024-02-15'),{start:'2024-02-01',end:'2024-02-29'});assert.equal(daysBetween('2023-02-01',getMonthRange('2023-02-14').end)+1,28);assert.equal(daysBetween('2024-04-01',getMonthRange('2024-04-20').end)+1,30);assert.equal(daysBetween('2024-12-01',getMonthRange('2024-12-14').end)+1,31);assert.equal(moveMonth('2024-12-01',1),'2025-01-01');});
test('monthly analysis includes only the selected calendar month and preserves net spending rules',()=>{const rows=[{date:'2024-01-31',cents:500,type:'Expense'},{date:'2024-02-01',cents:3000,type:'Expense'},{date:'2024-02-29',cents:500,type:'Refund'},{date:'2024-02-29',cents:10000,type:'Reimbursed'},{date:'2024-02-29',cents:12000,type:'Payment'},{date:'2024-03-01',cents:900,type:'Expense'}];const current=rangeRows(rows,getMonthRange('2024-02-10'));assert.equal(current.length,4);assert.equal(net(current),-7500);assert.equal(net(rangeRows(rows,getMonthRange(moveMonth('2024-02-01',-1)))),500);});

test('deposits are accepted but never reduce net spending',()=>{const rows=parseCSV('date,description,amount,category,type\n2026-12-25,Salary,100,Other,Deposit\n2026-12-25,Coffee,5,Dining,Expense');assert.equal(rows[0].type,'Deposit');assert.equal(net(rows),500);assert.equal(gross(rows),500);});

test('refunds and reimbursements reduce daily, category, monthly and biweekly net totals without deducting deposits or payments',()=>{
 const rows=[
  {date:'2026-12-25',category:'Dining',type:'Expense',cents:10000},
  {date:'2026-12-25',category:'Dining',type:'Refund',cents:1500},
  {date:'2026-12-25',category:'Dining',type:'Reimbursed',cents:3500},
  {date:'2026-12-25',category:'Other',type:'Deposit',cents:20000},
  {date:'2026-12-25',category:'Other',type:'Payment',cents:10000},
  {date:'2027-01-02',category:'Dining',type:'Reimbursed',cents:2000},
  {date:'2027-01-08',category:'Dining',type:'Expense',cents:9999}
 ];
 assert.equal(net(rows.filter(r=>r.date==='2026-12-25')),5000);
 assert.equal(net(periodRows(rows,0)),3000);
 assert.equal(net(rangeRows(rows,getMonthRange('2026-12-25'))),5000);
 assert.equal(net(filterCategory(periodRows(rows,0),'Dining')),3000);
 assert.equal(gross(periodRows(rows,0)),10000);
 assert.equal(net(rows.filter(r=>r.date==='2027-01-02')),-2000);
});
