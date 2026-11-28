package com.aluformix.ocrprobe;

import android.content.ComponentName;
import android.content.Intent;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.UiObject2;
import androidx.test.uiautomator.Until;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.regex.Pattern;
import static org.junit.Assert.*;

/** Instala el APK firmado existente y comprueba la OTA real; no crea cuentas. */
@RunWith(AndroidJUnit4.class)
public class ProductionOtaTest {
    @Test public void downloadsAndLaunchesPublishedUpdate() throws Exception {
        UiDevice device=UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
        String audience=InstrumentationRegistry.getArguments().getString("audience","cliente");
        assertTrue(audience.equals("cliente") || audience.equals("empresa"));
        String app="com.aluformix."+audience;
        String revision=InstrumentationRegistry.getArguments().getString("revision","28 nov · 1");
        Intent intent=new Intent(Intent.ACTION_MAIN);
        intent.addCategory(Intent.CATEGORY_LAUNCHER);
        intent.setComponent(new ComponentName(app,app+".MainActivity"));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        InstrumentationRegistry.getInstrumentation().getTargetContext().startActivity(intent);
        assertTrue("El APK debe abrir login",device.wait(Until.hasObject(By.text("Inicia sesión")),60000));
        UiObject2 download=device.wait(Until.findObject(By.text(Pattern.compile("Descargar",Pattern.CASE_INSENSITIVE))),60000);
        assertNotNull("Debe ofrecer descargar la OTA real",download);
        download.click();
        UiObject2 apply=device.wait(Until.findObject(By.text(Pattern.compile("Aplicar ahora",Pattern.CASE_INSENSITIVE))),180000);
        assertNotNull("La descarga debe terminar y ofrecer aplicar",apply);
        apply.click();
        assertTrue("Debe arrancar con la revisión publicada",device.wait(Until.hasObject(By.textContains(revision)),90000));
        assertTrue("La revisión nueva conserva el login",device.wait(Until.hasObject(By.text("Inicia sesión")),15000));
        device.executeShellCommand("am force-stop "+app);
        InstrumentationRegistry.getInstrumentation().getTargetContext().startActivity(intent);
        assertTrue("La actualización debe persistir tras cerrar y abrir",device.wait(Until.hasObject(By.textContains(revision)),60000));
        System.out.println("OTA real "+revision+" aplicada y persistente en "+audience+"; sin cuentas ni pedidos.");
    }
}
