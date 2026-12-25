"""MQTT Adapter (Mosquitto) with graceful in-process fallback when broker is unavailable."""
from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from typing import Any, Dict, List

from app.core.config import settings

logger = logging.getLogger("resqnova.mqtt")


class MqttAdapter:
    def __init__(self) -> None:
        self.enabled = settings.MQTT_ENABLED
        self.connected = False
        self.mode = "in-process-fallback"
        self._client = None
        self.recent_messages: List[Dict[str, Any]] = []

    def connect(self) -> None:
        if not self.enabled:
            self.mode = "in-process-fallback"
            self.connected = False
            return
        try:
            import paho.mqtt.client as mqtt  # type: ignore

            client = mqtt.Client()
            client.connect(settings.MQTT_BROKER_HOST, settings.MQTT_BROKER_PORT, keepalive=30)
            client.loop_start()
            self._client = client
            self.connected = True
            self.mode = "mosquitto-broker"
            logger.info("Connected to MQTT broker at %s:%s", settings.MQTT_BROKER_HOST, settings.MQTT_BROKER_PORT)
        except Exception as exc:
            self.connected = False
            self.mode = "in-process-fallback"
            logger.warning("MQTT broker unavailable (%s). Using in-process fallback.", exc)

    def publish(self, topic_suffix: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        topic = f"{settings.MQTT_TOPIC_PREFIX}/{topic_suffix}"
        record = {
            "topic": topic,
            "mode": self.mode,
            "payload": payload,
            "published_at": datetime.now(timezone.utc).isoformat(),
        }
        if self.connected and self._client is not None:
            try:
                self._client.publish(topic, json.dumps(payload, default=str), qos=1)
                record["status"] = "published_mqtt"
            except Exception as exc:
                record["status"] = "fallback_buffered"
                record["error"] = str(exc)
        else:
            record["status"] = "fallback_buffered"

        self.recent_messages.insert(0, record)
        self.recent_messages = self.recent_messages[:50]
        return record

    def status(self) -> Dict[str, Any]:
        return {
            "enabled": self.enabled,
            "connected": self.connected,
            "mode": self.mode,
            "broker": f"{settings.MQTT_BROKER_HOST}:{settings.MQTT_BROKER_PORT}",
            "buffered_count": len(self.recent_messages),
        }


mqtt_adapter = MqttAdapter()
