-- Atomic device ingestion. Only the trusted server may invoke this function.
create or replace function public.ingest_device_reading(p_device uuid, p_owner uuid, p_token_hash text, p_reading jsonb, p_firmware text, p_event uuid)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  d public.device_registry%rowtype;
  incoming public.sensor_readings%rowtype;
  existing public.sensor_readings%rowtype;
begin
  select * into d from public.device_registry
    where device_id = p_device and user_id = p_owner
    for update;
  if not found or not d.enabled or d.token_hash is distinct from p_token_hash then
    return 'unauthorized';
  end if;
  incoming := pg_catalog.jsonb_populate_record(null::public.sensor_readings, p_reading);
  if incoming.device_id is distinct from p_device or incoming.user_id is distinct from p_owner
     or incoming.simulated is distinct from false or incoming.reading_id is null
     or incoming.sensor_id is null or incoming.sequence is null then
    raise exception 'Invalid reading identity';
  end if;
  select * into existing from public.sensor_readings
    where device_id = p_device and reading_id = incoming.reading_id;
  if found then
    if (pg_catalog.to_jsonb(existing) - array['id','received_at','quality'])
       = (pg_catalog.to_jsonb(incoming) - array['id','received_at','quality']) then
      return 'duplicate';
    end if;
    return 'conflict';
  end if;
  if exists (select 1 from public.sensor_readings where device_id = p_device
    and sensor_id = incoming.sensor_id and sequence = incoming.sequence) then
    return 'conflict';
  end if;
  insert into public.sensor_readings(user_id,device_id,reading_id,sensor_id,sequence,tank_id,metric,value,normalized_value,unit,observed_at,quality,simulated,metadata)
    values(p_owner,p_device,incoming.reading_id,incoming.sensor_id,incoming.sequence,incoming.tank_id,incoming.metric,incoming.value,incoming.normalized_value,incoming.unit,incoming.observed_at,incoming.quality,false,incoming.metadata);
  update public.device_registry set last_seen_at = pg_catalog.now(),
    firmware_version = coalesce(p_firmware, firmware_version),
    last_sequence = greatest(last_sequence,incoming.sequence),
    pipeline_state = case when incoming.quality = 'GOOD' then 'LIVE' else 'DELAYED' end
    where device_id = p_device and user_id = p_owner;
  insert into public.spine_events(id,user_id,correlation_id,event_type,aggregate_type,aggregate_id,payload)
    values(p_event,p_owner,'telemetry:' || p_device::text || ':' || incoming.reading_id,
      'sensor.reading_ingested','device',p_device::text,
      pg_catalog.jsonb_build_object('tank_id',incoming.tank_id,'metric',incoming.metric,'observed_at',incoming.observed_at));
  return 'accepted';
end;
$$;
revoke all on function public.ingest_device_reading(uuid,uuid,text,jsonb,text,uuid) from public, anon, authenticated;
grant execute on function public.ingest_device_reading(uuid,uuid,text,jsonb,text,uuid) to service_role;
