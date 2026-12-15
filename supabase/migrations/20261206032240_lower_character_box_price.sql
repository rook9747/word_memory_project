-- 캐릭터 뽑기 가격 150 → 30코인 (open_box가 boxes.price를 읽으므로 함수는 그대로)
update public.boxes set price = 30 where key = 'character';
