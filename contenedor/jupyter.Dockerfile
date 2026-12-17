# -----------------------------------------------------------------------------
# Jupyter Lab del entorno (Actividad 2)
# Extiende la imagen scipy-notebook agregando PyTorch (CPU) para el notebook
# de entrenamiento de IA. La instalacion se hace aqui para no depender de la
# celda `!pip install` del notebook en cada ejecucion.
# -----------------------------------------------------------------------------
FROM jupyter/scipy-notebook:latest

# PyTorch (solo CPU): el notebook entrena sobre CPU.
RUN pip install --no-cache-dir \
    torch torchvision torchaudio \
    --index-url https://download.pytorch.org/whl/cpu
