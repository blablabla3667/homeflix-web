const fs = require('fs');
fetch('https://phim.nguonc.com/api/films/phim-moi-cap-nhat?page=1')
  .then(res => res.json())
  .then(data => {
    fs.writeFileSync('nguonc.json', JSON.stringify(data, null, 2));
    console.log('done');
  });
