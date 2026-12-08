const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseRoomCode, roomInviteUrl, CINEMA_URL } = require('../src/utils/roomLinks.js');
test('room codes and public invitations lead to the same room', () => {
  assert.equal(parseRoomCode(' x7k2q9 '), 'X7K2Q9');
  const invitation = roomInviteUrl('X7K2Q9');
  assert.equal(invitation, CINEMA_URL + '/?room=X7K2Q9');
  assert.equal(parseRoomCode(invitation), 'X7K2Q9');
  assert.equal(parseRoomCode(CINEMA_URL + '/?room=x7k2q9'), 'X7K2Q9');
});
test('unrelated websites, fake hosts and malformed invitations are rejected', () => {
  for (const value of ['', 'abcdefg', 'X7K2', 'javascript:alert(1)', CINEMA_URL + '/admin?room=X7K2Q9', CINEMA_URL + '.example.org/?room=X7K2Q9', 'https://example.org/?room=X7K2Q9', CINEMA_URL + '/']) assert.throws(() => parseRoomCode(value));
});

test('invitations from the old cinema address still open the room', () => {
  assert.equal(CINEMA_URL, 'https://smotrim-vmeste-b0b2c.web.app');
  assert.equal(parseRoomCode('https://smotrim-vmeste-cinema.aglowwood10.chatgpt.site/?room=x7k2q9'), 'X7K2Q9');
  assert.equal(parseRoomCode('https://smotrim-vmeste-b0b2c.firebaseapp.com/?room=X7K2Q9'), 'X7K2Q9');
  assert.throws(() => parseRoomCode('https://smotrim-vmeste-b0b2c.web.app.evil.test/?room=X7K2Q9'));
});
