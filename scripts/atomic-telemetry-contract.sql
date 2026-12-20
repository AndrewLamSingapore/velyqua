-- Run only against a disposable migrated database with at least one auth user.
begin;
do $contract$
begin
  if has_function_privilege('anon','public.ingest_device_reading(uuid,uuid,text,jsonb,text,uuid)','EXECUTE')
    or has_function_privilege('authenticated','public.ingest_device_reading(uuid,uuid,text,jsonb,text,uuid)','EXECUTE')
    or not has_function_privilege('service_role','public.ingest_device_reading(uuid,uuid,text,jsonb,text,uuid)','EXECUTE') then
    raise exception 'Ingestion execution privileges incorrect';
  end if;
end;
$contract$;
do $contract$
declare
  owner_id uuid;
  device uuid := 'e0a00000-0000-4000-8000-000000000001';
  event_id uuid := 'e0a00000-0000-4000-8000-000000000002';
  reading jsonb;
  result text;
begin
  select id into owner_id from auth.users limit 1;
  if owner_id is null then raise exception 'Disposable auth fixture required'; end if;
  insert into public.device_registry(device_id,user_id,name,token_hash)
    values(device,owner_id,'atomic test','fixture-hash');
  set local role service_role;
  reading := jsonb_build_object('user_id',owner_id,'device_id',device,
    'reading_id','reading-test-001','sensor_id','sensor-test-001','sequence',42,
    'tank_id','test','metric','temperature','value',25.1,'normalized_value',25,
    'unit','C','observed_at','2026-12-20T00:00:00Z','quality','GOOD','simulated',false,'metadata','{}'::jsonb);
  result := public.ingest_device_reading(device,owner_id,'fixture-hash',reading,null,event_id);
  if result is distinct from 'accepted' then raise exception 'Initial admission failed: %',result; end if;
  result := public.ingest_device_reading(device,owner_id,'fixture-hash',reading || '{"quality":"SUSPECT"}',null,event_id);
  if result is distinct from 'duplicate' then raise exception 'Replay failed: %',result; end if;
  result := public.ingest_device_reading(device,owner_id,'fixture-hash',reading || '{"value":26}',null,event_id);
  if result is distinct from 'conflict' then raise exception 'Changed value accepted'; end if;
  result := public.ingest_device_reading(device,owner_id,'fixture-hash',reading || '{"reading_id":"reading-test-002"}',null,event_id);
  if result is distinct from 'conflict' then raise exception 'Sequence conflict accepted'; end if;
  result := public.ingest_device_reading(device,owner_id,'wrong',reading,null,event_id);
  if result is distinct from 'unauthorized' then raise exception 'Invalid token accepted'; end if;
  result := public.ingest_device_reading(device,'e0a00000-0000-4000-8000-000000000099','fixture-hash',reading,null,event_id);
  if result is distinct from 'unauthorized' then raise exception 'Cross-account admission accepted'; end if;
  update public.device_registry set enabled=false where device_id=device;
  result := public.ingest_device_reading(device,owner_id,'fixture-hash',reading,null,event_id);
  if result is distinct from 'unauthorized' then raise exception 'Disabled device accepted'; end if;
  update public.device_registry set enabled=true where device_id=device;
  begin
    perform public.ingest_device_reading(device,owner_id,'fixture-hash',
      reading || '{"reading_id":"reading-test-003","sequence":43}',null,event_id);
    raise exception 'Expected event collision';
  exception when unique_violation then null;
  end;
  if (select count(*) from public.sensor_readings where device_id=device) <> 1
    or (select last_sequence from public.device_registry where device_id=device) is distinct from 42
    or (select count(*) from public.spine_events where aggregate_id=device::text) <> 1 then
    raise exception 'Atomic rollback or replay integrity failed';
  end if;
end;
$contract$;
rollback;
