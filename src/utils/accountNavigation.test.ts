import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAccountSubViewFromPath,
  buildAccountSubViewPath,
  resolveAccountBackTarget,
  isAccountSubViewPath
} from './accountNavigation.ts';

describe('accountNavigation pure helpers', () => {
  it('parses account sub-page paths cleanly across /account, /dashboard, and /profile prefixes', () => {
    assert.equal(parseAccountSubViewFromPath('/account'), 'overview');
    assert.equal(parseAccountSubViewFromPath('/dashboard'), 'overview');
    assert.equal(parseAccountSubViewFromPath('/account/bookmarks'), 'bookmarks');
    assert.equal(parseAccountSubViewFromPath('/account/applications'), 'applications');
    assert.equal(parseAccountSubViewFromPath('/account/scholarships'), 'scholarships');
    assert.equal(parseAccountSubViewFromPath('/account/documents'), 'documents');
    assert.equal(parseAccountSubViewFromPath('/account/academic'), 'academic');
    assert.equal(parseAccountSubViewFromPath('/account/profile'), 'profile');
    assert.equal(parseAccountSubViewFromPath('/account/streak'), 'streak');
    assert.equal(parseAccountSubViewFromPath('/account/edit'), 'edit');
    assert.equal(parseAccountSubViewFromPath('/dashboard/edit/'), 'edit');
    assert.equal(parseAccountSubViewFromPath('/account/unknown'), 'overview');
  });

  it('builds canonical sub-view URLs and detects inner sub-pages accurately', () => {
    assert.equal(buildAccountSubViewPath('overview'), '/account');
    assert.equal(buildAccountSubViewPath('edit'), '/account/edit');
    assert.equal(buildAccountSubViewPath('profile'), '/account/profile');
    assert.equal(buildAccountSubViewPath('streak'), '/account/streak');
    assert.equal(buildAccountSubViewPath('bookmarks'), '/account/bookmarks');
    assert.equal(isAccountSubViewPath('/account'), false);
    assert.equal(isAccountSubViewPath('/account/edit'), true);
    assert.equal(isAccountSubViewPath('/account/profile'), true);
    assert.equal(isAccountSubViewPath('/account/streak'), true);
    assert.equal(isAccountSubViewPath('/account/documents'), true);
  });

  it('always steps back strictly one level from any sub-page or Edit Profile to Account overview', () => {
    assert.equal(resolveAccountBackTarget('bookmarks'), 'overview');
    assert.equal(resolveAccountBackTarget('applications'), 'overview');
    assert.equal(resolveAccountBackTarget('scholarships'), 'overview');
    assert.equal(resolveAccountBackTarget('documents'), 'overview');
    assert.equal(resolveAccountBackTarget('profile'), 'overview');
    assert.equal(resolveAccountBackTarget('streak'), 'overview');
    assert.equal(resolveAccountBackTarget('academic'), 'overview');
    assert.equal(resolveAccountBackTarget('edit'), 'overview');
  });
});
