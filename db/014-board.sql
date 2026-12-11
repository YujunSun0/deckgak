-- 영상 배치 그림에서 읽은 자리. {at: 초, cells:[{name,row,col,items}], unknown:[글자], model, read_at}
-- 배치 그림이 없던 영상은 {cells: []}로 남겨 다시 읽지 않는다. 비어 있으면(null) 아직 안 읽은 것.
alter table deck_sources add column board jsonb;
