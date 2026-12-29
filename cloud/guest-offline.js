// The guest site has no account to unlock or sync when the network returns.
document.querySelector("#status").textContent = "访客学习";
document.querySelector("#practice h2").textContent = "请联网后继续学习";
document.querySelector("#practice p").textContent =
  "已保存的记录留在当前浏览器。访客版不提供离线词书，请保留已打开的练习，联网后再重试。";
