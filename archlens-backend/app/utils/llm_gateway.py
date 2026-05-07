import json
import time

import google.generativeai as genai
from json_repair import repair_json
from PIL import Image

from app.config import settings


class LLMGateway:
    def __init__(self):
        genai.configure(api_key=settings.gemini_api_key)
        self.model = genai.GenerativeModel(settings.gemini_model)
        self._last_call = 0
        self._min_interval = 60 / settings.gemini_rpm_limit

    def _rate_limit(self) -> None:
        elapsed = time.time() - self._last_call
        if elapsed < self._min_interval:
            time.sleep(self._min_interval - elapsed)
        self._last_call = time.time()

    def _clean_llm_output(self, raw: str) -> str:
        cleaned = raw.strip()

        if cleaned.startswith("```"):
            lines = cleaned.splitlines()
            if lines:
                lines = lines[1:]
            if lines and lines[-1].strip() == "```":
                lines = lines[:-1]
            cleaned = "\n".join(lines).strip()

        return cleaned

    def vision_call(self, image_path: str, prompt: str, retries: int = 3) -> dict | None:
        img = Image.open(image_path)

        for attempt in range(retries):
            try:
                self._rate_limit()
                response = self.model.generate_content([prompt, img])
                cleaned = self._clean_llm_output(response.text)
                return json.loads(repair_json(cleaned))
            except Exception as exc:
                print(f"Vision call attempt {attempt + 1} failed: {exc}")
                if attempt == retries - 1:
                    return None
                time.sleep(2 ** attempt)

        return None

    def text_call(self, prompt: str, retries: int = 3) -> dict | None:
        for attempt in range(retries):
            try:
                self._rate_limit()
                response = self.model.generate_content(prompt)
                cleaned = self._clean_llm_output(response.text)
                return json.loads(repair_json(cleaned))
            except Exception as exc:
                print(f"Text call attempt {attempt + 1} failed: {exc}")
                if attempt == retries - 1:
                    return None
                time.sleep(2 ** attempt)

        return None

    def langchain_vision_call(self, image_path: str, prompt_text: str) -> dict | None:
        """
        Vision analysis using Gemini 2.5 Pro via LangChain.
        This is the PRIMARY vision path — not a fallback.
        Raises on failure rather than silently degrading.
        """
        from langchain_core.messages import HumanMessage
        from app.utils.llm_providers import get_gemini_vision
        import base64

        with open(image_path, "rb") as f:
            image_data = base64.b64encode(f.read()).decode("utf-8")

        model = get_gemini_vision()
        message = HumanMessage(content=[
            {"type": "text", "text": prompt_text},
            {
                "type": "image_url",
                "image_url": {"url": f"data:image/png;base64,{image_data}"}
            }
        ])
        self._rate_limit()
        response = model.invoke([message])
        raw = self._clean_llm_output(response.content)
        return json.loads(repair_json(raw))

    def langchain_claude_call(self, prompt_text: str, system_prompt: str = "") -> str | None:
        """
        Text generation using Claude 3.5 Sonnet via AWS Bedrock.
        This is the PRIMARY path for summarisation and Terraform generation.
        Used by SummarisationAgent and IaCAgent exclusively.
        Raises on failure — do not catch silently.
        """
        from langchain_core.messages import HumanMessage, SystemMessage
        from app.utils.llm_providers import get_claude_sonnet

        model = get_claude_sonnet()
        messages = []
        if system_prompt:
            messages.append(SystemMessage(content=system_prompt))
        messages.append(HumanMessage(content=prompt_text))

        self._rate_limit()
        response = model.invoke(messages)
        return response.content

    def langchain_claude_iac_call(self, prompt_text: str, system_prompt: str = "") -> str | None:
        """
        Terraform generation using Claude 3.5 Sonnet with extended token limit.
        Separate from langchain_claude_call because IaC output can be very large.
        """
        from langchain_core.messages import HumanMessage, SystemMessage
        from app.utils.llm_providers import get_claude_sonnet_for_iac

        model = get_claude_sonnet_for_iac()
        messages = []
        if system_prompt:
            messages.append(SystemMessage(content=system_prompt))
        messages.append(HumanMessage(content=prompt_text))

        self._rate_limit()
        response = model.invoke(messages)
        return response.content
