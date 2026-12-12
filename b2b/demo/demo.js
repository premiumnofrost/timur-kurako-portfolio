"use strict";
// Working in-browser CSV validator. No network calls, third-party services or stored inputs.
(function () {
  const sample = [
    "order_id;client;amount;date",
    "1001;Компания А;12500;2026-12-01",
    "1002;Компания Б;-300;2026-12-02",
    "1003;Компания В;7300;2026-12-03",
    "1003;Компания В;7300;2026-12-03",
    "1004;Компания Г;8900;2026-13-01",
    "1005;;3400;2026-12-07",
    "1006;Компания Д;5100;2026-12-08"
  ].join("\n");
  const required = ["order_id", "client", "amount", "date"];
  const $ = (id) => document.getElementById(id);
  const input = $("source"), upload = $("upload");
  let current = null;

  function detectSeparator(header) {
    let semi = 0, comma = 0, quoted = false;
    for (let i = 0; i < header.length; i++) {
      const c = header[i];
      if (c === '"') { if (quoted && header[i+1] === '"') { i++; continue; } quoted = !quoted; }
      else if (!quoted && c === ';') semi++;
      else if (!quoted && c === ',') comma++;
    }
    return semi >= comma ? ';' : ',';
  }

  function parseCSV(raw) {
    if (raw.length > 1500000) throw new Error("Слишком большой файл. Максимум 1,5 МБ.");
    const normalized = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    const header = normalized.split("\n")[0];
    const separator = detectSeparator(header);
    const rows = [];
    let field = "", row = [], quote = false;
    for (let i=0; i<normalized.length; i++) {
      const c=normalized[i];
      if (c === '"') {
        if (quote && normalized[i+1] === '"') { field+='"'; i++; }
        else if (!quote && field.trim() !== "") { field += '"'; }
        else quote = !quote;
      } else if (!quote && c === separator) {
        row.push(field); field="";
      } else if (!quote && c === "\n") {
        row.push(field); field="";
        if (row.some(v=>String(v).trim()!=="")) rows.push(row);
        row=[];
      } else field+=c;
    }
    if (quote) throw new Error("CSV содержит незакрытую кавычку.");
    row.push(field);
    if (row.some(v=>String(v).trim()!=="")) rows.push(row);
    if (rows.length === 0) throw new Error("Добавьте CSV с заголовками.");
    if (rows.length > 15001) throw new Error("Максимум 15 000 записей для браузерной версии.");
    const headers=rows.shift().map(x=>x.trim().toLowerCase());
    const missing=required.filter(x=>!headers.includes(x));
    if (missing.length) throw new Error("Не найдены обязательные колонки: " + missing.join(", "));
    if (new Set(headers).size !== headers.length) throw new Error("В заголовках есть повторяющиеся названия колонок.");
    return {rows,headers,separator};
  }

  function validISODate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const y=Number(s.slice(0,4)),m=Number(s.slice(5,7)),d=Number(s.slice(8,10));
    if (y<1900 || y>2200 || m<1 || m>12 || d<1 || d>31) return false;
    const day=new Date(Date.UTC(y,m-1,d));
    return day.getUTCFullYear()===y && day.getUTCMonth()===m-1 && day.getUTCDate()===d;
  }

  function validate(raw) {
    const {rows,headers}=parseCSV(raw), idx={};
    for (const key of required) idx[key]=headers.indexOf(key);
    const seen=new Set(),records=[],good=[],errors=[];
    rows.forEach((cols,i)=>{
      const problems=[];
      if (cols.length !== headers.length) problems.push("Число столбцов не совпадает с заголовком");
      const get = key => String(cols[idx[key]]===undefined ? "" : cols[idx[key]]).trim();
      const id=get("order_id"),client=get("client"),amount=get("amount"),date=get("date");
      if (!id) problems.push("Нет ID заказа");
      else if(seen.has(id)) problems.push("Повторяется ID");
      else seen.add(id);
      if (!client) problems.push("Не заполнен клиент");
      const a=amount.replace(/\s+/g,"").replace(",",".");
      if (!/^\d+(?:\.\d{1,2})?$/.test(a) || Number(a)<=0 || !Number.isFinite(Number(a))) problems.push("Неверная сумма");
      if (!validISODate(date)) problems.push("Неверная дата, нужен формат ГГГГ-ММ-ДД");
      const row={line:i+2,id,client,amount,date,problems};
      records.push(row);
      if (problems.length) errors.push(row);
      else good.push(row);
    });
    return {records,good,errors};
  }

  function td(row,text,label) {
    const el=document.createElement("td");
    if (label) el.className=label;
    el.textContent=text;
    row.appendChild(el);
  }
  function display(result) {
    $("total").textContent=String(result.records.length);
    $("valid").textContent=String(result.good.length);
    $("invalid").textContent=String(result.errors.length);
    $("issue-label").textContent=String(result.errors.length);
    $("run-status").textContent="Проверено";
    const preview=$("preview");preview.replaceChildren();
    for(const r of result.records.slice(0,12)) {
      const tr=document.createElement("tr");
      td(tr,String(r.line));
      td(tr,r.id||"—");
      td(tr,r.client||"—");
      td(tr,r.amount||"—");
      td(tr,r.problems.length?"Ошибка":"ОК",r.problems.length?"fail":"pass");
      preview.appendChild(tr);
    }
    if(result.records.length===0) {
      const tr=document.createElement("tr");const cell=document.createElement("td");
      cell.colSpan=5;cell.textContent="Записей нет";tr.appendChild(cell);preview.appendChild(tr);
    }
    const issues=$("issues");issues.replaceChildren();
    for (const r of result.errors.slice(0,30)) {
      const li=document.createElement("li");
      const strong=document.createElement("strong");strong.textContent="Строка "+r.line+": ";
      li.append(strong,document.createTextNode(r.problems.join("; ")));
      issues.appendChild(li);
    }
    if(result.errors.length===0) {
      const li=document.createElement("li");li.textContent="Ошибок нет";issues.appendChild(li);
    }
    if(result.errors.length>30){
      const li=document.createElement("li");li.textContent="И ещё "+(result.errors.length-30)+" ошибок в файле экспорта.";issues.appendChild(li);
    }
    $("download-valid").disabled=result.good.length===0;
    $("download-errors").disabled=result.errors.length===0;
  }
  function fail(message) {
    current=null;
    $("run-status").textContent=message;
    $("total").textContent="0";$("valid").textContent="0";$("invalid").textContent="0";
    $("issue-label").textContent="1";
    $("preview").replaceChildren();
    const tr=document.createElement("tr"),cell=document.createElement("td");
    cell.colSpan=5;cell.textContent="Проверьте исходные данные";tr.appendChild(cell);$("preview").appendChild(tr);
    const li=document.createElement("li");li.textContent=message;$("issues").replaceChildren(li);
    $("download-valid").disabled=true;$("download-errors").disabled=true;
  }
  function run() {
    try{current=validate(input.value);display(current);}
    catch(e){fail(e.message||"Не удалось прочитать данные");}
  }
  function safeCell(v) {
    const str=String(v==null?"":v);
    const escaped=/^[\s]*[=+@\-]/.test(str)?"'"+str:str;
    return '"'+escaped.replace(/"/g,'""')+'"';
  }
  function exportRows(rows,headers) {
    return "\uFEFF"+[headers.map(safeCell).join(";")].concat(rows.map(r=>r.map(safeCell).join(";"))).join("\r\n")+"\r\n";
  }
  function download(name,text) {
    const blob=new Blob([text],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  $("run").addEventListener("click",run);
  $("sample").addEventListener("click",()=>{input.value=sample;upload.value="";run();});
  upload.addEventListener("change",async()=>{
    const f=upload.files && upload.files[0];if(!f)return;
    if(f.size>1500000){fail("Файл больше 1,5 МБ.");return;}
    try { input.value=await f.text();run(); }
    catch (e){fail("Не удалось прочитать файл");}
  });
  $("download-valid").addEventListener("click",()=>{
    if(!current)return;
    download("validated.csv",exportRows(current.good.map(r=>[r.id,r.client,r.amount,r.date]),required));
  });
  $("download-errors").addEventListener("click",()=>{
    if(!current)return;
    download("errors.csv",exportRows(current.errors.map(r=>[r.line,r.id,r.client,r.amount,r.date,r.problems.join("; ")]),["line","order_id","client","amount","date","reason"]));
  });
  input.value=sample;run();
  // Expose just pure functions for deterministic browser tests; no private data or browser persistence.
  window.CSVChecker={parseCSV,validate,validISODate};
})();
