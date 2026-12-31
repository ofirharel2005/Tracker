Before raising the version number: `git show HEAD:index.html > old.html`. The "תקן בעיה" button goes back to that file.

Checks: `node check/live.js` and `node check/audit.js . ok,down,hang`. Each ends with `BAD <number>`; 0 is good.
