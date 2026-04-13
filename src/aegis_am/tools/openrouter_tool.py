def get_reasoning(defect):
    try:
        response = client.chat.completions.create(
            model="meta-llama/llama-3-8b-instruct",
            messages=[
                {"role": "system", "content": "You are an expert in LPBF."},
                {"role": "user", "content": f"Explain cause and fix for defect: {defect}"}
            ]
        )

        return response.choices[0].message.content

    except Exception as e:
        return f"LLM failed: {str(e)}"