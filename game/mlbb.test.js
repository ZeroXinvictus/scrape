/**
▸ 𝗡𝗮𝗺𝗲 : mlbb.test.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : Self-test modul protokol Mobile Legends: Bang Bang (game/mlbb.js)
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark
**/

const assert = require('assert')
const mlbb = require('./mlbb')

const req = mlbb.buildStalkRequest('123456789', '1234')
assert.strictEqual(req.cmdId, 10143)
assert.strictEqual(req.responseCmdId, 10144)
assert.deepStrictEqual(req.fields, { ulUid: '123456789', uiSvrId: 1234, sRewardPredictId: '' })

const base = mlbb.getProto('Cmd_Role_GetPlayerBaseInfo_SC')
assert.strictEqual(base.source, '08255.luac.lua')
assert.ok(base.fields.some(f => f.name === 'ulUid' && f.id === 0))
assert.ok(base.fields.some(f => f.name === 'sName' && f.id === 2))
assert.ok(base.fields.some(f => f.name === 'iBattleTotalNum' && f.id === 22))

const loginAuth = mlbb.getProto('Cmd_Login_Auth_CS')
assert.strictEqual(loginAuth.fields.length, 25)
assert.strictEqual(loginAuth.fields[0].name, 'sAccountName')

assert.strictEqual(mlbb.data.cmdIds.CmdId_Login_Auth_CS, 1)
assert.strictEqual(mlbb.data.cmdIds.CmdId_Role_GetPlayerBaseInfo_SC, 10144)
assert.strictEqual(mlbb.data.cmdIds.CmdId_Role_GetVisitorList_CS, 111061)
assert.strictEqual(mlbb.data.cmdIds.CmdId_Role_GetLikerList_SC, 111064)

const calls = []
const client = mlbb.createClient({ send: r => { calls.push(r); return r } })
client.stalk('42', '3001')
client.findFriend('SomePlayer')
client.findFriend('99')
assert.strictEqual(calls[0].cmdId, 10143)
assert.strictEqual(calls[0].fields.uiSvrId, 3001)
assert.strictEqual(calls[1].cmdId, 11153)
assert.strictEqual(calls[1].fields.sName, 'SomePlayer')
assert.strictEqual(calls[2].fields.ulUid, '99')

assert.throws(() => mlbb.buildStalkRequest('abc', '1'), /uid wajib angka/)
assert.throws(() => mlbb.buildStalkRequest('1', 'x'), /zone wajib angka/)
assert.throws(() => mlbb.getProto('nope'), /proto tidak ditemukan/)

console.log(JSON.stringify({ status: true, result: 'selftest ok: ' + calls.length + ' request' }, null, 2))
