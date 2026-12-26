document.getElementById('add-position')?.addEventListener('click',()=>{
  const list=document.getElementById('experience');
  list.append(document.getElementById('position').content.cloneNode(true));
  list.lastElementChild.querySelector('input').focus();
});
document.addEventListener('click',event=>{
  if(event.target.matches('[data-remove]'))event.target.closest('fieldset').remove();
});
