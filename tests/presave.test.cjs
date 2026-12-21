'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('PapiJo presave registers independently and aggregates delegated child maximum scores', () => {
  for (const officialHandler of [undefined, () => {}]) {
    const registry = officialHandler ? { 'H5P.QuestionSet': officialHandler } : {};
    const calls = [];
    const validatedScores = [];
    function Presave() {}
    Presave.prototype.process = function (library, params) {
      calls.push([library, params]);
      return { maxScore: params.maxScore };
    };
    Presave.checkNestedRequirements = (content, requirement) => {
      assert.equal(requirement, 'content.questions');
      return content.questions !== undefined;
    };
    Presave.isInt = Number.isInteger;
    Presave.validateScore = (score) => validatedScores.push(score);

    const context = vm.createContext({ H5PPresave: registry, H5PEditor: { Presave } });
    vm.runInContext(
      fs.readFileSync(path.join(__dirname, '..', 'presave.js'), 'utf8'),
      context,
      { filename: 'presave.js' }
    );

    assert.equal(typeof registry['H5P.QuestionSetPapiJo'], 'function');
    assert.equal(registry['H5P.QuestionSet'], officialHandler);
    assert.equal(Object.hasOwn(registry, 'H5P.QuestionSet'), Boolean(officialHandler));

    const questions = [
      { library: 'H5P.MultiChoice 1.16', params: { maxScore: 3 } },
      { library: 'H5P.TrueFalse 1.8', params: { maxScore: 1 } },
      { library: 'H5P.MockQuestion 1.0', params: { maxScore: '5' } },
      { library: 'H5P.MockQuestion 1.0' },
      { params: {} }
    ];
    const results = [];
    registry['H5P.QuestionSetPapiJo']({ questions }, (result) => results.push(result));

    assert.deepEqual(calls, questions.slice(0, 3).map(({ library, params }) => [library, params]));
    calls.forEach(([, params], index) => assert.equal(params, questions[index].params));
    assert.deepEqual(validatedScores, [4]);
    assert.equal(results.length, 1);
    assert.equal(results[0].maxScore, 4);
  }
});
