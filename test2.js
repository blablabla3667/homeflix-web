const fs = require('fs');
fetch('https://phim.nguonc.com/danh-sach/phim-bo')
.then(r => r.text())
.then(t => {
  const match = t.match(/<img[^>]+Post[^>]+>/g);
  console.log(match ? match.slice(0, 1) : 'No match');
})
.catch(e => console.error(e));
