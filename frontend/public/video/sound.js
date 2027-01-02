// Browsers only start a video by themselves when it is muted, so the music waits for a click.
const video = document.querySelector('video');
const button = document.getElementById('sound');
const update = () => { button.hidden = !video.muted && video.volume > 0; };

button.addEventListener('click', () => {
  video.muted = false;
  if (video.volume === 0) video.volume = 1;
  video.currentTime = 0;
  video.play();
  video.focus();
});
video.addEventListener('volumechange', update);
update();
