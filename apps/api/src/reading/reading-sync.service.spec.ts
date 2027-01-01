import { createDatabase } from '../database/database.provider';
import { ReadingSyncService } from './reading-sync.service';
describe('ReadingSyncService', () => {
 let h: ReturnType<typeof createDatabase>; let s: ReadingSyncService;
 beforeEach(()=>{h=createDatabase(':memory:');s=new ReadingSyncService(h.client);});
 afterEach(()=>h.client.close());
 it('applies bookmark and progress once when a batch is retried',()=>{
  const ops=[{operationId:'b',type:'bookmark.upsert',payload:{id:'b1',editionId:'hafs',surah:1,ayah:1,createdAt:'2027-01-01T00:00:00.000Z'}},{operationId:'p',type:'progress.save',payload:{editionId:'hafs',pageNumber:2,updatedAt:'2027-01-01T00:00:00.000Z'}}];
  expect(s.applyBatch('a',ops)).toMatchObject({applied:['b','p'],duplicates:[],rejected:[]});
  expect(s.applyBatch('a',ops)).toMatchObject({applied:[],duplicates:['b','p'],rejected:[]});
 });
 it('synchronizes reading goals with last-write-wins timestamps',()=>{
  const op={operationId:'goal',type:'goals.save',payload:{targetPages:12,targetMinutes:30,updatedAt:'2027-01-01T00:00:00.000Z'}};
  expect(s.applyBatch('a',[op]).applied).toEqual(['goal']);
  expect(h.client.prepare('SELECT target_pages AS targetPages,target_minutes AS targetMinutes FROM reading_goals WHERE profile_id=?').get('a')).toMatchObject({targetPages:12,targetMinutes:30});
 });
 it('synchronizes session lifecycle and unique pages',()=>{
  const ops=[{operationId:'1',type:'session.start',payload:{id:'ss',editionId:'hafs',startedAt:'2027-01-01T00:00:00.000Z',startPage:4}},{operationId:'2',type:'session.page',payload:{sessionId:'ss',pageNumber:5,visitedAt:'2027-01-01T00:01:00.000Z'}},{operationId:'3',type:'session.page',payload:{sessionId:'ss',pageNumber:5,visitedAt:'2027-01-01T00:02:00.000Z'}},{operationId:'4',type:'session.finish',payload:{sessionId:'ss',endedAt:'2027-01-01T00:03:00.000Z'}}];
  expect(s.applyBatch('a',ops).applied).toEqual(['1','2','3','4']);
  expect(h.client.prepare('SELECT COUNT(*) AS count FROM reading_session_pages WHERE session_id=?').get('ss')).toMatchObject({count:1});
 });
 it('isolates profiles and receipts',()=>{const op={operationId:'same',type:'progress.save',payload:{editionId:'hafs',pageNumber:7,updatedAt:'2027-01-01T00:00:00.000Z'}};s.applyBatch('a',[op]);expect(s.applyBatch('b',[op]).applied).toEqual(['same']);});
 it('exposes an ordered, profile-scoped change feed with stable cursors',()=>{
  s.applyBatch('profile-a',[
   {operationId:'first',type:'progress.save',payload:{editionId:'hafs',pageNumber:2,updatedAt:'2027-01-01T00:00:00.000Z'}},
   {operationId:'second',type:'goals.save',payload:{targetPages:10,targetMinutes:20,updatedAt:'2027-01-01T00:01:00.000Z'}},
  ]);
  const first=s.getChanges('profile-a',0,1);
  expect(first.changes).toMatchObject([{cursor:1,operationId:'first',type:'progress.save'}]);
  expect(first.nextCursor).toBe(1);
  const second=s.getChanges('profile-a',first.nextCursor,10);
  expect(second.changes).toMatchObject([{cursor:2,operationId:'second',type:'goals.save'}]);
  expect(second.nextCursor).toBe(2);
  expect(s.getChanges('profile-b',0,10)).toMatchObject({changes:[],nextCursor:0});
  s.applyBatch('profile-a',[{operationId:'first',type:'progress.save',payload:{editionId:'hafs',pageNumber:2,updatedAt:'2027-01-01T00:00:00.000Z'}}]);
  expect(s.getChanges('profile-a',0,10).changes).toHaveLength(2);
 });
 it('rejects invalid pull cursors and page sizes',()=>{
  expect(()=>s.getChanges('a',-1,10)).toThrow();
  expect(()=>s.getChanges('a',0,101)).toThrow();
 });
 it('does not publish rejected operations to the change feed',()=>{
  s.applyBatch('a',[{operationId:'bad',type:'progress.save',payload:{editionId:'hafs',pageNumber:605,updatedAt:'2027-01-01T00:00:00.000Z'}}]);
  expect(s.getChanges('a',0,10)).toMatchObject({changes:[],nextCursor:0});
 });
 it('does not record invalid operations as applied',()=>{expect(s.applyBatch('a',[{operationId:'bad',type:'progress.save',payload:{editionId:'hafs',pageNumber:605,updatedAt:'2027-01-01T00:00:00.000Z'}}]).rejected).toHaveLength(1);});
});