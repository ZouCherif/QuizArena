const test=require('node:test');const assert=require('node:assert/strict');const rateLimit=require('../middlewares/rateLimit');
test('request limiter isolates IPs and returns 429 after threshold',()=>{
  const middleware=rateLimit({max:2,windowMs:60000});
  function call(ip){let result;const res={set(){return this;},status(n){result=n;return this;},json(){return this;},sendStatus(n){result=n;return this;}};middleware({ip},res,()=>{result=200;});return result;}
  assert.equal(call('one'),200);assert.equal(call('one'),200);assert.equal(call('one'),429);assert.equal(call('two'),200);
});
