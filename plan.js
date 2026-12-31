const day = 86400000
const serial = (year, month, date) => Date.UTC(year, month, date) / day + 25569

function plan(bills, test, sheetId, year, month, capacity) {
  const first = serial(year, month-1, 1)
  const previous = serial(year, month-2, 1)
  const end = serial(year, month, 1)
  const between = (n,a,b) => Number.isFinite(n) && n >= a && n < b
  if (test.some(([n]) => between(n,first,end))) throw Error('That month is already in Test.')
  const rows = bills.flatMap(([n],i) => between(n,previous,first)
    ? [{index:i, date:Math.min(first + Math.floor(n) - previous,end-1)}] : [])
  if (!rows.length) throw Error('No bills found for the preceding month in Bills.')
  const start = test.length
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

function prepare(bills, existing, test, sheetId, year, month) {
  const fresh = !existing || !test.length
  const capacity = existing?.gridProperties.rowCount ?? 1000
  if (!fresh && (test.length < 2 || test[0][1] !== 'Item' || test[0][5] !== 'Balance'))
    throw Error('Unexpected layout in Test. No changes made.')
  const result = plan(bills, fresh ? [[],[]] : test, sheetId, year, month, capacity)
  if (!fresh) return result
  const setup = []
  if (!existing) setup.push({addSheet:{properties:{sheetId,title:'Test',
    gridProperties:{frozenRowCount:1,rowCount:capacity,columnCount:6}}}})
  const last = bills.findLastIndex(([n])=>Number.isFinite(n) &&
    n>=serial(year,month-2,1) && n<serial(year,month-1,1)) + 1
  const header = {startRowIndex:0,endRowIndex:2,startColumnIndex:0,endColumnIndex:6}
  setup.push({copyPaste:{source:{...header,sheetId:0},destination:{...header,sheetId},pasteType:'PASTE_NORMAL'}},
    {updateCells:{start:{sheetId,rowIndex:1,columnIndex:1},rows:[{values:[
      {userEnteredValue:{stringValue:'Opening balance'}},{},{},{},
      {userEnteredValue:{formulaValue:'=Bills!$F$'+last}}]}],fields:'userEnteredValue'}})
  for (const [i,pixelSize] of [120,340,130,130,130,150].entries())
    setup.push({updateDimensionProperties:{range:{sheetId,dimension:'COLUMNS',startIndex:i,endIndex:i+1},
      properties:{pixelSize},fields:'pixelSize'}})
  result.requests.unshift(...setup)
  return result
}
