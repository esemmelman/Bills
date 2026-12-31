const day = 86400000
const serial = (year, month, date) => Date.UTC(year, month, date) / day + 25569

function plan(bills, year, month, capacity) {
  const sheetId = 0
  const first = serial(year, month-1, 1)
  const previous = serial(year, month-2, 1)
  const end = serial(year, month, 1)
  const between = (n,a,b) => Number.isFinite(n) && n >= a && n < b
  if (bills.some(([n]) => between(n,first,end))) throw Error('That month is already in Bills.')
  const rows = bills.flatMap(([n],i) => between(n,previous,first)
    ? [{index:i, date:Math.min(first + Math.floor(n) - previous,end-1)}] : [])
  if (!rows.length) throw Error('No bills found for the preceding month in Bills.')
  const start = bills.length
  const stop = start + rows.length
  const range = (sheetId,startRowIndex,endRowIndex,startColumnIndex=0,endColumnIndex=6) =>
    ({sheetId,startRowIndex,endRowIndex,startColumnIndex,endColumnIndex})
  const requests = []
  if (stop > capacity) requests.push({appendDimension:{sheetId,dimension:'ROWS',length:stop-capacity}})
  for (let i=0; i<rows.length;) {
    const from = rows[i].index
    let j=i+1
    while (j<rows.length && rows[j].index===from+j-i) j++
    requests.push({copyPaste:{source:range(0,from,from+j-i),
      destination:range(sheetId,start+i,start+j),pasteType:'PASTE_NORMAL'}})
    i=j
  }
  requests.push({updateCells:{start:{sheetId,rowIndex:start,columnIndex:0},
    rows:rows.map(({date})=>({values:[{userEnteredValue:{numberValue:date}}]})),fields:'userEnteredValue'}},
    {repeatCell:{range:range(sheetId,start,stop,2,5),cell:{userEnteredFormat:{textFormat:{bold:false}}},
      fields:'userEnteredFormat.textFormat.bold'}})
  return {requests,count:rows.length}
}
